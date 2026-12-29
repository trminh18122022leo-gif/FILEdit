import { encode as encodePng } from "fast-png";
import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, renderSinglePdfPage, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import {
  ocrScanToolsOptionsSchema,
  ocrScanToolsToolDescriptor,
  type OcrScanToolsOptions,
} from "./ocr-scan-tools.meta";
import {
  autoCropBorders,
  enhanceContrastForOcr,
  estimateSkewAngle,
  rotateRgbaBilinear,
} from "./shared/image-ops";

export { ocrScanToolsOptionsSchema, type OcrScanToolsOptions } from "./ocr-scan-tools.meta";

export const ocrScanToolsPlugin = defineTool<OcrScanToolsOptions>({
  manifest: ocrScanToolsToolDescriptor.manifest,
  options: ocrScanToolsOptionsSchema,
  defaultOptions: ocrScanToolsToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = ocrScanToolsOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF scan.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const srcDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const totalPages = srcDoc.getPageCount();
    const outDoc = await PDFDocument.create();
    const report: Array<{ pageNumber: number; deskewAngleDeg: number; cropped: boolean }> = [];

    for (let pNum = 1; pNum <= totalPages; pNum++) {
      checkAborted(ctx.signal);
      const rendered = await renderSinglePdfPage(bytes, pNum, opts.dpi);
      let img = rendered.image;
      let angle = 0;
      let cropped = false;

      if (opts.autoDeskew) {
        angle = estimateSkewAngle(img);
        if (Math.abs(angle) >= 0.3) {
          img = rotateRgbaBilinear(img, angle);
        }
      }
      if (opts.autoCrop) {
        const res = autoCropBorders(img);
        img = res.image;
        cropped = res.cropped;
      }
      if (opts.enhanceContrast) {
        img = enhanceContrastForOcr(img);
      }

      const pngBytes = encodePng({ width: img.width, height: img.height, data: img.data, channels: 4 });
      const emb = await outDoc.embedPng(pngBytes);
      const pg = outDoc.addPage([rendered.widthPt, rendered.heightPt]);
      pg.drawImage(emb, { x: 0, y: 0, width: rendered.widthPt, height: rendered.heightPt });
      report.push({ pageNumber: pNum, deskewAngleDeg: angle, cropped });
    }

    const outBytes = await outDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`cleaned_scan_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã làm đẹp ${totalPages} trang scan (tự xoay thẳng, cắt viền & tăng tương phản).`,
        en: `Cleaned ${totalPages} scanned page(s) (deskew, auto-crop & contrast).`,
      },
      metadata: { kind: "ocr.scan-tools", pages: report },
    };
  },
});
