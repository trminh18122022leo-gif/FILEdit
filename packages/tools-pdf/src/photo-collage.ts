import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  photoCollageOptionsSchema,
  photoCollageToolDescriptor,
  type PhotoCollageOptions,
} from "./photo-collage.meta";
import { checkAborted, embedAnyImageInPdf, MM_TO_PT, PAPER_SIZES_PT } from "./shared";

export { photoCollageOptionsSchema, type PhotoCollageOptions } from "./photo-collage.meta";

function drawCropTicks(
  page: ReturnType<PDFDocument["addPage"]>,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const len = 5;
  const c = rgb(0.45, 0.45, 0.45);
  const t = 0.5;
  // Bottom-left
  page.drawLine({ start: { x: x - len, y }, end: { x, y }, thickness: t, color: c });
  page.drawLine({ start: { x, y: y - len }, end: { x, y }, thickness: t, color: c });
  // Bottom-right
  page.drawLine({ start: { x: x + w, y }, end: { x: x + w + len, y }, thickness: t, color: c });
  page.drawLine({ start: { x: x + w, y: y - len }, end: { x: x + w, y }, thickness: t, color: c });
  // Top-left
  page.drawLine({ start: { x: x - len, y: y + h }, end: { x, y: y + h }, thickness: t, color: c });
  page.drawLine({ start: { x, y: y + h }, end: { x, y: y + h + len }, thickness: t, color: c });
  // Top-right
  page.drawLine({ start: { x: x + w, y: y + h }, end: { x: x + w + len, y: y + h }, thickness: t, color: c });
  page.drawLine({ start: { x: x + w, y: y + h }, end: { x: x + w, y: y + h + len }, thickness: t, color: c });
}

export const photoCollagePlugin = defineTool<PhotoCollageOptions>({
  ...photoCollageToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    if (input.length === 0) throw new Error("Vui lòng chọn 1–30 ảnh.");
    const opts = photoCollageOptionsSchema.parse(options);

    const pdfDoc = await PDFDocument.create();
    const images = [];
    for (let i = 0; i < input.length; i++) {
      checkAborted(ctx.signal);
      const ref = input[i]!;
      const bytes = await ctx.files.getBytes(ref);
      const check = validateFileInput(bytes, ["image/jpeg", "image/png", "image/webp"], ref.mime);
      if (!check.ok) throw new Error(`Ảnh thứ ${i + 1} không hợp lệ: ${check.error}`);
      images.push(await embedAnyImageInPdf(pdfDoc, bytes, check.detectedMime));
      ctx.progress({ percent: Math.round(((i + 1) / input.length) * 50) });
    }

    const paper = PAPER_SIZES_PT[opts.pageSize]!;
    const gap = opts.spacingMm * MM_TO_PT;
    const margin = 10 * MM_TO_PT;

    if (opts.mode === "id-3x4" || opts.mode === "id-4x6") {
      const cellW = (opts.mode === "id-3x4" ? 30 : 40) * MM_TO_PT;
      const cellH = (opts.mode === "id-3x4" ? 40 : 60) * MM_TO_PT;
      const cols = Math.max(1, Math.floor((paper.width - margin * 2 + gap) / (cellW + gap)));
      const rows = Math.max(1, Math.floor((paper.height - margin * 2 + gap) / (cellH + gap)));
      const perPage = cols * rows;

      const queue = images.flatMap((img) => Array.from({ length: opts.copiesPerPhoto }, () => img));
      let page = pdfDoc.addPage([paper.width, paper.height]);
      for (let i = 0; i < queue.length; i++) {
        if (i > 0 && i % perPage === 0) {
          page = pdfDoc.addPage([paper.width, paper.height]);
        }
        const slot = i % perPage;
        const c = slot % cols;
        const r = Math.floor(slot / cols);
        const x = margin + c * (cellW + gap);
        const y = paper.height - margin - (r + 1) * cellH - r * gap;
        const img = queue[i]!;
        // Center-fill maintaining aspect ratio
        const scale = Math.min(cellW / img.width, cellH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        page.drawRectangle({ x, y, width: cellW, height: cellH, borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.4 });
        page.drawImage(img, { x: x + (cellW - dw) / 2, y: y + (cellH - dh) / 2, width: dw, height: dh });
        if (opts.drawCutMarks) drawCropTicks(page, x, y, cellW, cellH);
      }
    } else {
      const cols = opts.columns;
      const rows = opts.rows;
      const perPage = cols * rows;
      const cellW = (paper.width - margin * 2 - gap * (cols - 1)) / cols;
      const cellH = (paper.height - margin * 2 - gap * (rows - 1)) / rows;

      let page = pdfDoc.addPage([paper.width, paper.height]);
      for (let i = 0; i < images.length; i++) {
        if (i > 0 && i % perPage === 0) {
          page = pdfDoc.addPage([paper.width, paper.height]);
        }
        const slot = i % perPage;
        const c = slot % cols;
        const r = Math.floor(slot / cols);
        const x = margin + c * (cellW + gap);
        const y = paper.height - margin - (r + 1) * cellH - r * gap;
        const img = images[i]!;
        const scale = Math.min(cellW / img.width, cellH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        page.drawImage(img, { x: x + (cellW - dw) / 2, y: y + (cellH - dh) / 2, width: dw, height: dh });
        if (opts.drawCutMarks) drawCropTicks(page, x, y, cellW, cellH);
      }
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(
      `filedit-collage-${opts.mode}.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã ghép ${images.length} ảnh (${opts.mode}) thành ${pdfDoc.getPageCount()} trang PDF.`,
        en: `Created ${opts.mode} photo collage from ${images.length} image(s) (${pdfDoc.getPageCount()} page(s)).`,
      },
      metadata: { imageCount: images.length, pageCount: pdfDoc.getPageCount(), mode: opts.mode },
    };
  },
});
