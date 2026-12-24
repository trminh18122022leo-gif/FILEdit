import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedVietnameseRegularFont,
  MM_TO_PT,
  PAPER_SIZES_PT,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import { txt2pdfOptionsSchema, txt2pdfToolDescriptor, type Txt2PdfOptions } from "./txt2pdf.meta";

export { txt2pdfOptionsSchema, type Txt2PdfOptions } from "./txt2pdf.meta";

function wrapParagraph(para: string, font: PDFFont, size: number, maxWidth: number): string[] {
  if (!para.trim()) return [""];
  const words = para.split(/\s+/);
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out;
}

export const txt2pdfPlugin = defineTool<Txt2PdfOptions>({
  ...txt2pdfToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp .txt.");
    const opts = txt2pdfOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["text/plain"], ref.mime);
    if (!check.ok) throw new Error(`Tệp văn bản không hợp lệ: ${check.error}`);

    const text = new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
    const pdfDoc = await PDFDocument.create();
    const font = await embedVietnameseRegularFont(pdfDoc);
    const paper = PAPER_SIZES_PT[opts.pageSize]!;
    const margin = opts.marginMm * MM_TO_PT;
    const maxW = paper.width - margin * 2;
    const step = opts.fontSize * opts.lineHeight;

    let page = pdfDoc.addPage([paper.width, paper.height]);
    let y = paper.height - margin - opts.fontSize;

    for (const para of text.split(/\r?\n/)) {
      const lines = wrapParagraph(para, font, opts.fontSize, maxW);
      for (const line of lines) {
        checkAborted(ctx.signal);
        if (y < margin) {
          page = pdfDoc.addPage([paper.width, paper.height]);
          y = paper.height - margin - opts.fontSize;
        }
        if (line) {
          page.drawText(line, {
            x: margin,
            y,
            size: opts.fontSize,
            font,
            color: rgb(0.11, 0.098, 0.09),
          });
        }
        y -= step;
      }
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã chuyển TXT sang PDF (${pdfDoc.getPageCount()} trang, chuẩn dấu tiếng Việt).`,
        en: `Converted TXT to PDF (${pdfDoc.getPageCount()} page(s)).`,
      },
      metadata: { pageCount: pdfDoc.getPageCount() },
    };
  },
});
