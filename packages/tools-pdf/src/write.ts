import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { defineTool } from "@filedit/plugin-sdk";
import { writeOptionsSchema, writeToolDescriptor, type WriteOptions } from "./write.meta";
import { checkAborted, embedVietnameseFonts, PAPER_SIZES_PT } from "./shared";

export { writeOptionsSchema, type WriteOptions } from "./write.meta";

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export const writePdfPlugin = defineTool<WriteOptions>({
  ...writeToolDescriptor,
  async run(ctx, _input, options) {
    checkAborted(ctx.signal);
    const opts = writeOptionsSchema.parse(options);
    const pdfDoc = await PDFDocument.create();
    const { regular, bold } = await embedVietnameseFonts(pdfDoc);
    const paper = PAPER_SIZES_PT[opts.pageSize]!;
    const marginX = 52;
    const maxW = paper.width - marginX * 2;
    const lineHeight = opts.fontSize * 1.55;

    let page = pdfDoc.addPage([paper.width, paper.height]);
    const accent = rgb(0.85, 0.467, 0.341);
    const ink = rgb(0.11, 0.098, 0.09);
    const muted = rgb(0.34, 0.325, 0.306);

    let y = paper.height - 62;

    if (opts.template === "cv") {
      page.drawRectangle({ x: 0, y: paper.height - 108, width: paper.width, height: 108, color: ink });
      page.drawRectangle({ x: 0, y: paper.height - 112, width: paper.width, height: 4, color: accent });
      page.drawText(opts.author || opts.title, { x: marginX, y: paper.height - 56, size: 24, font: bold, color: rgb(0.98, 0.976, 0.965) });
      page.drawText(opts.title, { x: marginX, y: paper.height - 80, size: 12, font: regular, color: accent });
      page.drawText(opts.subtitle, { x: marginX, y: paper.height - 98, size: 10, font: regular, color: rgb(0.72, 0.698, 0.65) });
      y = paper.height - 144;
    } else if (opts.template === "quote") {
      page.drawRectangle({ x: 0, y: paper.height - 10, width: paper.width, height: 10, color: accent });
      page.drawText(opts.title, { x: marginX, y, size: 22, font: bold, color: ink });
      y -= 24;
      page.drawText(`${opts.subtitle}  •  ${opts.author}`, { x: marginX, y, size: 10, font: regular, color: muted });
      y -= 18;
      page.drawLine({ start: { x: marginX, y }, end: { x: paper.width - marginX, y }, thickness: 1.2, color: accent });
      y -= 26;
    } else if (opts.template === "letter") {
      page.drawRectangle({ x: marginX, y: y + 18, width: 42, height: 4, color: accent });
      page.drawText(opts.title, { x: marginX, y: y - 4, size: 20, font: bold, color: ink });
      y -= 28;
      page.drawText(opts.subtitle, { x: marginX, y, size: 10, font: regular, color: muted });
      y -= 16;
      if (opts.author) {
        page.drawText(`Từ: ${opts.author}`, { x: marginX, y, size: 10, font: bold, color: ink });
        y -= 24;
      }
      page.drawLine({ start: { x: marginX, y }, end: { x: paper.width - marginX, y }, thickness: 0.6, color: rgb(0.84, 0.82, 0.78) });
      y -= 24;
    } else if (opts.title.trim()) {
      page.drawText(opts.title, { x: marginX, y, size: 18, font: bold, color: ink });
      y -= 30;
    }

    const lines = wrapText(opts.body, regular, opts.fontSize, maxW);
    for (const line of lines) {
      checkAborted(ctx.signal);
      if (y < 54) {
        page = pdfDoc.addPage([paper.width, paper.height]);
        y = paper.height - 56;
      }
      if (line.length > 0) {
        page.drawText(line, { x: marginX, y, size: opts.fontSize, font: regular, color: ink });
      }
      y -= lineHeight;
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(`filedit-${opts.template}.pdf`, "application/pdf", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã tạo tài liệu PDF mẫu ${opts.template} (${pdfDoc.getPageCount()} trang, chuẩn font Việt).`,
        en: `Created ${opts.template} PDF document (${pdfDoc.getPageCount()} page(s), Vietnamese fonts embedded).`,
      },
      metadata: { template: opts.template, pageCount: pdfDoc.getPageCount() },
    };
  },
});
