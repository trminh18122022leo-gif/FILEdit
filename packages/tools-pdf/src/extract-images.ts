import { unzlibSync, zipSync } from "fflate";
import { encode as encodePng } from "fast-png";
import { PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool, type FileRef } from "@filedit/plugin-sdk";
import {
  extractImagesOptionsSchema,
  extractImagesToolDescriptor,
  type ExtractImagesOptions,
} from "./extract-images.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { extractImagesOptionsSchema, type ExtractImagesOptions } from "./extract-images.meta";

function getNumber(dict: PDFDict, key: string): number {
  const val = dict.lookup(PDFName.of(key));
  return val instanceof PDFNumber ? val.asNumber() : 0;
}

function getFilterNames(dict: PDFDict): string[] {
  const f = dict.lookup(PDFName.of("Filter"));
  if (!f) return [];
  if (f instanceof PDFName) return [f.decodeText()];
  if ("asArray" in f && typeof (f as { asArray?: unknown }).asArray === "function") {
    return (f as { asArray: () => unknown[] }).asArray().map((x) =>
      x instanceof PDFName ? x.decodeText() : String(x)
    );
  }
  return [];
}

function colorSpaceChannels(dict: PDFDict): number {
  const cs = dict.lookup(PDFName.of("ColorSpace"));
  if (cs instanceof PDFName) {
    const name = cs.decodeText();
    if (name === "DeviceGray") return 1;
    if (name === "DeviceCMYK") return 4;
    return 3;
  }
  return 3;
}

function cmykToRgb(raw: Uint8Array, pixels: number): Uint8Array {
  const out = new Uint8Array(pixels * 3);
  for (let i = 0; i < pixels; i++) {
    const c = (raw[i * 4] ?? 0) / 255;
    const m = (raw[i * 4 + 1] ?? 0) / 255;
    const y = (raw[i * 4 + 2] ?? 0) / 255;
    const k = (raw[i * 4 + 3] ?? 0) / 255;
    out[i * 3] = Math.round(255 * (1 - c) * (1 - k));
    out[i * 3 + 1] = Math.round(255 * (1 - m) * (1 - k));
    out[i * 3 + 2] = Math.round(255 * (1 - y) * (1 - k));
  }
  return out;
}

function decodeAscii85(input: Uint8Array): Uint8Array {
  const out: number[] = [];
  const tuple: number[] = [];
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (ch <= 32) continue; // skip whitespace
    if (ch === 126) break; // '~>' EOD
    if (ch === 122 && tuple.length === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    if (ch < 33 || ch > 117) continue;
    tuple.push(ch - 33);
    if (tuple.length === 5) {
      let val = 0;
      for (const d of tuple) val = val * 85 + d;
      out.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
      tuple.length = 0;
    }
  }
  if (tuple.length > 0) {
    const pad = 5 - tuple.length;
    for (let i = 0; i < pad; i++) tuple.push(84);
    let val = 0;
    for (const d of tuple) val = val * 85 + d;
    const bytes = [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
    for (let i = 0; i < 4 - pad; i++) out.push(bytes[i]!);
  }
  return new Uint8Array(out);
}

export const extractImagesPlugin = defineTool<ExtractImagesOptions>({
  ...extractImagesToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = extractImagesOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const base = sanitizeBaseName(ref.name);
    const extracted: Array<{ name: string; mime: string; bytes: Uint8Array }> = [];
    const seenRefs = new Set<string>();

    const walkResources = (resourcesObj: unknown) => {
      if (!(resourcesObj instanceof PDFDict)) return;
      const xObjects = resourcesObj.lookup(PDFName.of("XObject"));
      if (!(xObjects instanceof PDFDict)) return;

      for (const [, rawRef] of xObjects.entries()) {
        checkAborted(ctx.signal);
        const refKey = String(rawRef);
        if (seenRefs.has(refKey)) continue;
        seenRefs.add(refKey);

        const obj = pdfDoc.context.lookup(rawRef);
        if (!(obj instanceof PDFRawStream)) continue;
        const subtype = obj.dict.lookup(PDFName.of("Subtype"));
        if (subtype === PDFName.of("Form")) {
          walkResources(obj.dict.lookup(PDFName.of("Resources")));
          continue;
        }
        if (subtype !== PDFName.of("Image")) continue;

        const w = getNumber(obj.dict, "Width");
        const h = getNumber(obj.dict, "Height");
        if (w < opts.minDimensionPx || h < opts.minDimensionPx) continue;

        const filters = getFilterNames(obj.dict);
        const idx = extracted.length + 1;

        let streamBytes = obj.contents;
        let remainingFilters = [...filters];
        if (remainingFilters[0] === "ASCII85Decode") {
          streamBytes = decodeAscii85(streamBytes);
          remainingFilters = remainingFilters.slice(1);
        }

        // Lossless raw JPEG passthrough!
        if (remainingFilters.includes("DCTDecode")) {
          const raw = new Uint8Array(streamBytes.byteLength);
          raw.set(streamBytes);
          extracted.push({ name: `${base}-img-${idx}.jpg`, mime: "image/jpeg", bytes: raw });
          continue;
        }

        // FlateDecode raw pixel stream -> lossless PNG
        if (remainingFilters.includes("FlateDecode") || remainingFilters.length === 0) {
          try {
            const rawPixels = remainingFilters.includes("FlateDecode")
              ? unzlibSync(streamBytes)
              : streamBytes;
            const channels = colorSpaceChannels(obj.dict);
            const expected = w * h * channels;
            if (rawPixels.byteLength < expected) continue;

            if (channels === 4) {
              const rgb = cmykToRgb(rawPixels, w * h);
              const png = encodePng({ width: w, height: h, data: rgb, depth: 8, channels: 3 });
              extracted.push({ name: `${base}-img-${idx}.png`, mime: "image/png", bytes: png });
            } else {
              const png = encodePng({
                width: w,
                height: h,
                data: rawPixels.subarray(0, expected),
                depth: 8,
                channels: channels === 1 ? 1 : 3,
              });
              extracted.push({ name: `${base}-img-${idx}.png`, mime: "image/png", bytes: png });
            }
          } catch {
            // skip unsupported predictor/compressed stream
          }
        }
      }
    };

    for (const page of pdfDoc.getPages()) {
      walkResources(page.node.Resources());
    }

    if (extracted.length === 0) {
      throw new Error("Không tìm thấy ảnh nhúng gốc nào trong tệp PDF này.");
    }

    const outputs: FileRef[] = [];
    if (opts.bundleAsZip) {
      const zipEntries: Record<string, Uint8Array> = {};
      for (const item of extracted) {
        zipEntries[item.name] = item.bytes;
      }
      const zipped = zipSync(zipEntries, { level: 0 });
      outputs.push(await ctx.files.put(`${base}-images.zip`, "application/zip", zipped));
    } else {
      for (const item of extracted) {
        outputs.push(await ctx.files.put(item.name, item.mime, item.bytes));
      }
    }

    ctx.progress({ percent: 100 });
    return {
      outputs,
      summary: {
        vi: `Đã trích xuất nguyên bản ${extracted.length} ảnh gốc không giảm chất lượng.`,
        en: `Extracted ${extracted.length} lossless original embedded image(s).`,
      },
      metadata: {
        imageCount: extracted.length,
        formats: extracted.map((e) => e.mime),
      },
    };
  },
});
