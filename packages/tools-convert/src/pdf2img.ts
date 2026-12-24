import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool, type FileRef } from "@filedit/plugin-sdk";
import {
  checkAborted,
  encodeGray8ToPng,
  encodeRgbaToFormat,
  encodeRgbaToRgbBytes,
  gray8ToPackedBw1Bit,
  parsePageRange,
  renderPdfPages,
  rgbaToGray8,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import { pdf2imgOptionsSchema, pdf2imgToolDescriptor, type Pdf2ImgOptions } from "./pdf2img.meta";
import { encodeMultiPageTiff, type TiffPageInput } from "./shared/tiff-encoder";

export { pdf2imgOptionsSchema, type Pdf2ImgOptions } from "./pdf2img.meta";

function applyColorDepthToRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  depth: Pdf2ImgOptions["colorDepth"]
): Uint8ClampedArray {
  if (depth === "24bit") return rgba;
  const gray = rgbaToGray8(rgba, width, height);
  const src =
    depth === "1bit" ? gray8ToPackedBw1Bit(gray, width, height, 165, "floyd-steinberg").binaryGray : gray;
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const v = src[i] ?? 255;
    out[i * 4] = v;
    out[i * 4 + 1] = v;
    out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return out;
}

export const pdf2imgPlugin = defineTool<Pdf2ImgOptions>({
  ...pdf2imgToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = pdf2imgOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    let targetPages: number[] | undefined;
    if (opts.pages.trim()) {
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
      targetPages = parsePageRange(opts.pages, doc.getPageCount()).map((i) => i + 1);
    }

    ctx.progress({ percent: 15, message: `Đang render trang ở ${opts.dpi} DPI...` });
    const rendered = await renderPdfPages(bytes, opts.dpi, targetPages);
    const base = sanitizeBaseName(ref.name);

    if (opts.format === "tiff") {
      const tiffPages: TiffPageInput[] = [];
      for (const rp of rendered) {
        checkAborted(ctx.signal);
        const { width, height, data } = rp.image;
        if (opts.colorDepth === "24bit") {
          tiffPages.push({
            width,
            height,
            data: encodeRgbaToRgbBytes(data, width, height),
            colorDepth: "24bit",
            dpi: opts.dpi,
          });
        } else if (opts.colorDepth === "8bit") {
          tiffPages.push({
            width,
            height,
            data: rgbaToGray8(data, width, height),
            colorDepth: "8bit",
            dpi: opts.dpi,
          });
        } else {
          const gray = rgbaToGray8(data, width, height);
          const { packed } = gray8ToPackedBw1Bit(gray, width, height, 165, "floyd-steinberg");
          tiffPages.push({ width, height, data: packed, colorDepth: "1bit", dpi: opts.dpi });
        }
      }
      const tiffBytes = encodeMultiPageTiff(tiffPages);
      const outRef = await ctx.files.put(`${base}.tiff`, "image/tiff", tiffBytes);
      ctx.progress({ percent: 100 });
      return {
        outputs: [outRef],
        summary: {
          vi: `Đã xuất ${rendered.length} trang PDF thành 1 tệp TIFF đa trang (${opts.dpi} DPI, ${opts.colorDepth}).`,
          en: `Exported ${rendered.length} page(s) as multi-page TIFF (${opts.dpi} DPI, ${opts.colorDepth}).`,
        },
        metadata: { format: "tiff", pageCount: rendered.length, dpi: opts.dpi, colorDepth: opts.colorDepth },
      };
    }

    const outputs: FileRef[] = [];
    const ext = opts.format === "jpeg" ? "jpg" : opts.format;
    const mime = `image/${opts.format}`;

    for (let i = 0; i < rendered.length; i++) {
      checkAborted(ctx.signal);
      const rp = rendered[i]!;
      let imgBytes: Uint8Array;
      if (opts.format === "png" && opts.colorDepth === "8bit") {
        const gray = rgbaToGray8(rp.image.data, rp.image.width, rp.image.height);
        imgBytes = encodeGray8ToPng(gray, rp.image.width, rp.image.height);
      } else {
        const adjusted = applyColorDepthToRgba(
          rp.image.data,
          rp.image.width,
          rp.image.height,
          opts.colorDepth
        );
        imgBytes = await encodeRgbaToFormat(
          adjusted,
          rp.image.width,
          rp.image.height,
          opts.format,
          opts.quality
        );
      }
      outputs.push(await ctx.files.put(`${base}-p${rp.pageNumber}.${ext}`, mime, imgBytes));
      ctx.progress({ percent: Math.round(30 + ((i + 1) / rendered.length) * 65) });
    }

    ctx.progress({ percent: 100 });
    return {
      outputs,
      summary: {
        vi: `Đã xuất ${outputs.length} ảnh ${opts.format.toUpperCase()} (${opts.dpi} DPI, ${opts.colorDepth}).`,
        en: `Exported ${outputs.length} ${opts.format.toUpperCase()} image(s) (${opts.dpi} DPI, ${opts.colorDepth}).`,
      },
      metadata: { format: opts.format, outputCount: outputs.length, dpi: opts.dpi, colorDepth: opts.colorDepth },
    };
  },
});
