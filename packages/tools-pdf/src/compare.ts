import { encode as encodePng } from "fast-png";
import { PDFDocument, rgb } from "pdf-lib";
import pixelmatch from "pixelmatch";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { pdfCompareOptionsSchema, pdfCompareToolDescriptor, type PdfCompareOptions } from "./compare.meta";
import {
  checkAborted,
  embedVietnameseFontFamily,
  extractPdfPagesText,
  renderSinglePdfPage,
} from "./shared";

export { pdfCompareOptionsSchema, type PdfCompareOptions } from "./compare.meta";

function toDataUrl(pngBytes: Uint8Array): string {
  const b64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(pngBytes).toString("base64")
      : btoa(Array.from(pngBytes, (b) => String.fromCharCode(b)).join(""));
  return `data:image/png;base64,${b64}`;
}

export const pdfComparePlugin = defineTool<PdfCompareOptions>({
  manifest: pdfCompareToolDescriptor.manifest,
  options: pdfCompareOptionsSchema,
  defaultOptions: pdfCompareToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = pdfCompareOptionsSchema.parse(rawOptions);
    const [fileA, fileB] = input;
    if (!fileA || !fileB) throw new Error("Cần cung cấp đúng 2 tệp PDF để so sánh.");
    const [bytesA, bytesB] = await Promise.all([ctx.files.getBytes(fileA), ctx.files.getBytes(fileB)]);
    const checkA = validateFileInput(bytesA, ["application/pdf"], fileA.mime);
    const checkB = validateFileInput(bytesB, ["application/pdf"], fileB.mime);
    if (!checkA.ok) throw new Error(checkA.error ?? "Tệp PDF thứ 1 không hợp lệ.");
    if (!checkB.ok) throw new Error(checkB.error ?? "Tệp PDF thứ 2 không hợp lệ.");
    checkAborted(ctx.signal);

    const [textsA, textsB] =
      opts.mode === "pixel"
        ? [[], []]
        : await Promise.all([extractPdfPagesText(bytesA), extractPdfPagesText(bytesB)]);

    const docA = await PDFDocument.load(bytesA, { updateMetadata: false });
    const docB = await PDFDocument.load(bytesB, { updateMetadata: false });
    const maxPages = Math.max(docA.getPageCount(), docB.getPageCount());

    const pageReports: Array<{
      pageNumber: number;
      diffPixels: number;
      totalPixels: number;
      diffPercent: number;
      textChanged: boolean;
      addedSnippet: string;
      removedSnippet: string;
    }> = [];

    let beforePngDataUrl: string | undefined;
    let afterPngDataUrl: string | undefined;
    let diffPngDataUrl: string | undefined;

    const reportDoc = await PDFDocument.create();
    const { regular, bold } = await embedVietnameseFontFamily(reportDoc, "be-vietnam-pro", { subset: true });

    const summaryPage = reportDoc.addPage([595.28, 841.89]);
    summaryPage.drawText("Báo cáo So sánh PDF — FILEdit", { x: 48, y: 790, size: 18, font: bold, color: rgb(0.11, 0.1, 0.09) });
    summaryPage.drawText(`Bản A: ${fileA.name} (${docA.getPageCount()} trang)`, { x: 48, y: 758, size: 11, font: regular });
    summaryPage.drawText(`Bản B: ${fileB.name} (${docB.getPageCount()} trang)`, { x: 48, y: 740, size: 11, font: regular });

    let sy = 700;
    for (let p = 1; p <= maxPages; p++) {
      checkAborted(ctx.signal);
      const tA = textsA.find((x) => x.pageNumber === p)?.text ?? "";
      const tB = textsB.find((x) => x.pageNumber === p)?.text ?? "";
      const textChanged = opts.mode !== "pixel" && tA !== tB;

      let diffPixels = 0;
      let totalPixels = 0;
      let diffPercent = 0;

      if (opts.mode !== "text" && p <= docA.getPageCount() && p <= docB.getPageCount()) {
        const [rA, rB] = await Promise.all([
          renderSinglePdfPage(bytesA, p, opts.dpi),
          renderSinglePdfPage(bytesB, p, opts.dpi),
        ]);
        const w = Math.min(rA.image.width, rB.image.width);
        const h = Math.min(rA.image.height, rB.image.height);
        const crop = (img: typeof rA.image) => {
          if (img.width === w && img.height === h) return img.data;
          const out = new Uint8ClampedArray(w * h * 4);
          for (let y = 0; y < h; y++) {
            out.set(img.data.subarray(y * img.width * 4, y * img.width * 4 + w * 4), y * w * 4);
          }
          return out;
        };
        const dA = crop(rA.image);
        const dB = crop(rB.image);
        const diffBuf = new Uint8ClampedArray(w * h * 4);
        diffPixels = pixelmatch(dA, dB, diffBuf, w, h, { threshold: 0.1 });
        totalPixels = w * h;
        diffPercent = Number(((diffPixels / Math.max(1, totalPixels)) * 100).toFixed(3));

        const pngA = encodePng({ width: w, height: h, data: dA, channels: 4 });
        const pngB = encodePng({ width: w, height: h, data: dB, channels: 4 });
        const pngDiff = encodePng({ width: w, height: h, data: diffBuf, channels: 4 });

        if (p === 1) {
          beforePngDataUrl = toDataUrl(pngA);
          afterPngDataUrl = toDataUrl(pngB);
          diffPngDataUrl = toDataUrl(pngDiff);
        }

        if (diffPixels > 0) {
          const dp = reportDoc.addPage([595.28, 841.89]);
          dp.drawText(`Trang ${p} — Khác biệt pixel: ${diffPercent}% (${diffPixels} px)`, {
            x: 40,
            y: 800,
            size: 13,
            font: bold,
          });
          const embDiff = await reportDoc.embedPng(pngDiff);
          const scale = Math.min(515 / embDiff.width, 720 / embDiff.height);
          dp.drawImage(embDiff, {
            x: 40,
            y: 770 - embDiff.height * scale,
            width: embDiff.width * scale,
            height: embDiff.height * scale,
          });
        }
      }

      const addedSnippet = textChanged ? tB.slice(0, 120) : "";
      const removedSnippet = textChanged ? tA.slice(0, 120) : "";
      pageReports.push({
        pageNumber: p,
        diffPixels,
        totalPixels,
        diffPercent,
        textChanged,
        addedSnippet,
        removedSnippet,
      });

      if (sy > 80) {
        summaryPage.drawText(
          `Trang ${p}: Pixel diff ${diffPercent}% | Văn bản: ${textChanged ? "CÓ THAY ĐỔI" : "Giống nhau"}`,
          { x: 48, y: sy, size: 11, font: regular, color: textChanged || diffPixels > 0 ? rgb(0.75, 0.25, 0.15) : rgb(0.1, 0.5, 0.25) }
        );
        sy -= 22;
      }
    }

    const changedPages = pageReports.filter((r) => r.textChanged || r.diffPixels > 0).length;
    const outBytes = await reportDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put("compare_report.pdf", "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã so sánh ${maxPages} trang: phát hiện khác biệt trên ${changedPages} trang.`,
        en: `Compared ${maxPages} page(s): differences found on ${changedPages} page(s).`,
      },
      metadata: {
        kind: "pdf.compare",
        totalPages: maxPages,
        changedPages,
        pages: pageReports,
        beforePngDataUrl,
        afterPngDataUrl,
        diffPngDataUrl,
      },
    };
  },
});
