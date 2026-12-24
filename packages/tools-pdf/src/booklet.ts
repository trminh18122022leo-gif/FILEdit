import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { bookletOptionsSchema, bookletToolDescriptor, type BookletOptions } from "./booklet.meta";
import { checkAborted, MM_TO_PT, PAPER_SIZES_PT, sanitizeBaseName } from "./shared";

export { bookletOptionsSchema, type BookletOptions } from "./booklet.meta";

export const bookletPdfPlugin = defineTool<BookletOptions>({
  ...bookletToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF để tạo Booklet.");
    const opts = bookletOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const origPages = src.getPages();
    const paddedTotal = Math.ceil(origPages.length / 4) * 4;
    const base = PAPER_SIZES_PT[opts.targetPaper]!;
    const sheetW = Math.max(base.width, base.height);
    const sheetH = Math.min(base.width, base.height);
    const halfW = sheetW / 2;
    const gutter = opts.gutterMm * MM_TO_PT;
    const slotW = halfW - gutter;

    const out = await PDFDocument.create();
    const embedded = await out.embedPages(origPages);

    // Saddle-stitch order: sheets alternate [last, first], [second, last-1], ...
    const numSheets = paddedTotal / 2;
    for (let s = 0; s < numSheets; s++) {
      checkAborted(ctx.signal);
      const sheet = out.addPage([sheetW, sheetH]);
      const leftIdx = s % 2 === 0 ? paddedTotal - 1 - s : s;
      const rightIdx = s % 2 === 0 ? s : paddedTotal - 1 - s;

      const drawSlot = (pageIdx: number, xOffset: number, wAvail: number) => {
        if (pageIdx < 0 || pageIdx >= embedded.length) return; // padded blank page
        const ep = embedded[pageIdx]!;
        const scale = Math.min(wAvail / ep.width, (sheetH - 8) / ep.height);
        const dw = ep.width * scale;
        const dh = ep.height * scale;
        sheet.drawPage(ep, {
          x: xOffset + (wAvail - dw) / 2,
          y: (sheetH - dh) / 2,
          width: dw,
          height: dh,
        });
      };

      drawSlot(leftIdx, 0, slotW);
      drawSlot(rightIdx, halfW + gutter, slotW);

      if (opts.drawFoldLine) {
        sheet.drawLine({
          start: { x: halfW, y: 0 },
          end: { x: halfW, y: sheetH },
          thickness: 0.5,
          color: rgb(0.7, 0.7, 0.7),
          dashArray: [4, 4],
        });
      }
      ctx.progress({ percent: Math.round(((s + 1) / numSheets) * 95) });
    }

    const outBytes = await out.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-booklet.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã tạo Booklet ${numSheets} mặt in (bù ${paddedTotal - origPages.length} trang trắng thành ${paddedTotal} trang).`,
        en: `Created ${numSheets}-side booklet (padded ${paddedTotal - origPages.length} blank page(s) to ${paddedTotal}).`,
      },
      metadata: { sourcePages: origPages.length, paddedPages: paddedTotal, sheetSides: numSheets },
    };
  },
});
