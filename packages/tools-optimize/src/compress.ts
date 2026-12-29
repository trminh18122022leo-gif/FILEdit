import { encode as encodeJpeg } from "jpeg-js";
import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, renderSinglePdfPage, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { compressOptionsSchema, compressToolDescriptor, type CompressOptions } from "./compress.meta";

export { compressOptionsSchema, type CompressOptions } from "./compress.meta";

async function rebuildCompressedPdf(bytes: Uint8Array, dpi: number, quality: number): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(bytes, { updateMetadata: false });
  const totalPages = srcDoc.getPageCount();
  const outDoc = await PDFDocument.create();

  for (let pNum = 1; pNum <= totalPages; pNum++) {
    const rendered = await renderSinglePdfPage(bytes, pNum, dpi);
    const jpg = encodeJpeg(
      { data: Buffer.from(rendered.image.data), width: rendered.image.width, height: rendered.image.height },
      quality
    );
    const emb = await outDoc.embedJpg(new Uint8Array(jpg.data));
    const pg = outDoc.addPage([rendered.widthPt, rendered.heightPt]);
    pg.drawImage(emb, { x: 0, y: 0, width: rendered.widthPt, height: rendered.heightPt });
  }

  return outDoc.save({ useObjectStreams: true });
}

export const compressPdfPlugin = defineTool<CompressOptions>({
  manifest: compressToolDescriptor.manifest,
  options: compressOptionsSchema,
  defaultOptions: compressToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = compressOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const originalBytes = bytes.byteLength;
    const preset =
      opts.level === "extreme"
        ? { dpi: 90, quality: 38 }
        : opts.level === "light"
          ? { dpi: 150, quality: 78 }
          : { dpi: 120, quality: 58 };

    let outBytes = await rebuildCompressedPdf(bytes, preset.dpi, preset.quality);

    if (opts.targetSizeMB > 0) {
      const targetBytes = opts.targetSizeMB * 1024 * 1024;
      const candidates = [
        { dpi: 110, quality: 50 },
        { dpi: 90, quality: 38 },
        { dpi: 72, quality: 28 },
        { dpi: 60, quality: 22 },
      ];
      for (const c of candidates) {
        if (outBytes.byteLength <= targetBytes) break;
        checkAborted(ctx.signal);
        const attempt = await rebuildCompressedPdf(bytes, c.dpi, c.quality);
        if (attempt.byteLength < outBytes.byteLength) outBytes = attempt;
      }
    } else if (outBytes.byteLength > originalBytes && opts.level === "light") {
      // Fall back to pure object-stream repack if rasterizing made a tiny vector PDF larger
      const repacked = await PDFDocument.load(bytes, { updateMetadata: false });
      outBytes = await repacked.save({ useObjectStreams: true });
    }

    const savedPercent = Number((((originalBytes - outBytes.byteLength) / Math.max(1, originalBytes)) * 100).toFixed(1));
    const ref = await ctx.files.put(`compressed_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã nén ${(originalBytes / 1024).toFixed(1)} KB → ${(outBytes.byteLength / 1024).toFixed(1)} KB (giảm ${savedPercent}%).`,
        en: `Compressed ${(originalBytes / 1024).toFixed(1)} KB → ${(outBytes.byteLength / 1024).toFixed(1)} KB (${savedPercent}% saved).`,
      },
      metadata: {
        kind: "optimize.compress",
        level: opts.level,
        targetSizeMB: opts.targetSizeMB,
        originalBytes,
        compressedBytes: outBytes.byteLength,
        savedPercent,
      },
    };
  },
});
