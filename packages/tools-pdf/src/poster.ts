import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { posterOptionsSchema, posterToolDescriptor, type PosterOptions } from "./poster.meta";
import { checkAborted, MM_TO_PT, PAPER_SIZES_PT, sanitizeBaseName } from "./shared";

export { posterOptionsSchema, type PosterOptions } from "./poster.meta";

export const posterPdfPlugin = defineTool<PosterOptions>({
  ...posterToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = posterOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const out = await PDFDocument.create();
    const paper = PAPER_SIZES_PT[opts.paperSize]!;
    const overlap = opts.overlapMm * MM_TO_PT;
    const stepX = Math.max(40, paper.width - overlap);
    const stepY = Math.max(40, paper.height - overlap);

    const srcPages = src.getPages();
    const totalTiles = srcPages.length * opts.cols * opts.rows;
    let done = 0;

    for (let pi = 0; pi < srcPages.length; pi++) {
      const sp = srcPages[pi]!;
      const embedded = await out.embedPage(sp);
      const totalPosterW = stepX * opts.cols + overlap;
      const totalPosterH = stepY * opts.rows + overlap;
      const scale = Math.min(totalPosterW / embedded.width, totalPosterH / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;
      const offsetX = (totalPosterW - drawW) / 2;
      const offsetY = (totalPosterH - drawH) / 2;

      for (let r = 0; r < opts.rows; r++) {
        for (let c = 0; c < opts.cols; c++) {
          checkAborted(ctx.signal);
          const tile = out.addPage([paper.width, paper.height]);
          const originX = c * stepX;
          // Top-down row ordering
          const originY = (opts.rows - 1 - r) * stepY;

          tile.drawPage(embedded, {
            x: offsetX - originX,
            y: offsetY - originY,
            width: drawW,
            height: drawH,
          });

          if (opts.drawCutMarks && overlap > 0) {
            const markColor = rgb(0.85, 0.467, 0.341);
            if (c < opts.cols - 1) {
              tile.drawLine({
                start: { x: paper.width - overlap, y: 0 },
                end: { x: paper.width - overlap, y: paper.height },
                thickness: 0.6,
                color: markColor,
                dashArray: [5, 4],
              });
            }
            if (r < opts.rows - 1) {
              tile.drawLine({
                start: { x: 0, y: overlap },
                end: { x: paper.width, y: overlap },
                thickness: 0.6,
                color: markColor,
                dashArray: [5, 4],
              });
            }
          }
          done += 1;
          ctx.progress({ percent: Math.round((done / totalTiles) * 95) });
        }
      }
    }

    const outBytes = await out.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-poster-${opts.cols}x${opts.rows}.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã tách thành ${out.getPageCount()} tấm poster (${opts.cols}×${opts.rows}, overlap ${opts.overlapMm} mm).`,
        en: `Created ${out.getPageCount()} poster tile(s) (${opts.cols}×${opts.rows}, ${opts.overlapMm} mm overlap).`,
      },
      metadata: { tileCount: out.getPageCount(), cols: opts.cols, rows: opts.rows, overlapMm: opts.overlapMm },
    };
  },
});
