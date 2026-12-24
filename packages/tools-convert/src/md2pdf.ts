import { marked, type Token, type Tokens } from "marked";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedVietnameseFonts,
  MM_TO_PT,
  PAPER_SIZES_PT,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import { md2pdfOptionsSchema, md2pdfToolDescriptor, type Md2PdfOptions } from "./md2pdf.meta";

export { md2pdfOptionsSchema, type Md2PdfOptions } from "./md2pdf.meta";

function stripInlineMd(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

function wrapLines(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    if (!para.trim()) {
      out.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let cur = "";
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(cand, size) <= maxW) {
        cur = cand;
      } else {
        if (cur) out.push(cur);
        cur = w;
      }
    }
    if (cur) out.push(cur);
  }
  return out;
}

export const md2pdfPlugin = defineTool<Md2PdfOptions>({
  ...md2pdfToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp Markdown (.md).");
    const opts = md2pdfOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["text/markdown", "text/plain"], ref.mime);
    if (!check.ok) throw new Error(`Tệp Markdown không hợp lệ: ${check.error}`);

    const md = new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
    const tokens = marked.lexer(md, { gfm: true, breaks: false });

    const pdfDoc = await PDFDocument.create();
    const { regular, bold } = await embedVietnameseFonts(pdfDoc);
    const monoFont = await pdfDoc.embedFont(StandardFonts.Courier);
    const paper = PAPER_SIZES_PT[opts.pageSize]!;
    const margin = opts.marginMm * MM_TO_PT;
    const maxW = paper.width - margin * 2;
    const ink = rgb(0.11, 0.098, 0.09);
    const muted = rgb(0.34, 0.325, 0.306);
    const accent = rgb(0.85, 0.467, 0.341);
    const borderCol = rgb(0.82, 0.8, 0.77);

    let page = pdfDoc.addPage([paper.width, paper.height]);
    let y = paper.height - margin;

    const ensureSpace = (needed: number) => {
      if (y - needed < margin) {
        page = pdfDoc.addPage([paper.width, paper.height]);
        y = paper.height - margin;
      }
    };

    const renderToken = (tok: Token) => {
      checkAborted(ctx.signal);
      if (tok.type === "space") {
        y -= opts.fontSize * 0.5;
        return;
      }
      if (tok.type === "heading") {
        const h = tok as Tokens.Heading;
        const sizes = [22, 17, 14, 12.5, 11.5, 11];
        const sz = sizes[Math.min(5, h.depth - 1)]!;
        const lines = wrapLines(stripInlineMd(h.text), bold, sz, maxW);
        ensureSpace(sz * 1.5 * lines.length + 14);
        y -= 6;
        for (const line of lines) {
          y -= sz * 1.25;
          page.drawText(line, { x: margin, y, size: sz, font: bold, color: ink });
        }
        if (h.depth <= 2) {
          y -= 5;
          page.drawLine({
            start: { x: margin, y },
            end: { x: margin + maxW, y },
            thickness: h.depth === 1 ? 1.4 : 0.6,
            color: h.depth === 1 ? accent : borderCol,
          });
        }
        y -= 10;
        return;
      }
      if (tok.type === "paragraph") {
        const p = tok as Tokens.Paragraph;
        const lines = wrapLines(stripInlineMd(p.text), regular, opts.fontSize, maxW);
        for (const line of lines) {
          ensureSpace(opts.fontSize * 1.55);
          y -= opts.fontSize * 1.45;
          if (line) {
            page.drawText(line, { x: margin, y, size: opts.fontSize, font: regular, color: ink });
          }
        }
        y -= 6;
        return;
      }
      if (tok.type === "list") {
        const list = tok as Tokens.List;
        for (let i = 0; i < list.items.length; i++) {
          const item = list.items[i]!;
          const bullet = list.ordered ? `${i + 1}.` : "•";
          const txt = stripInlineMd(item.text);
          const lines = wrapLines(txt, regular, opts.fontSize, maxW - 18);
          for (let li = 0; li < lines.length; li++) {
            ensureSpace(opts.fontSize * 1.5);
            y -= opts.fontSize * 1.45;
            if (li === 0) {
              page.drawText(bullet, { x: margin + 4, y, size: opts.fontSize, font: bold, color: accent });
            }
            page.drawText(lines[li]!, { x: margin + 18, y, size: opts.fontSize, font: regular, color: ink });
          }
        }
        y -= 6;
        return;
      }
      if (tok.type === "blockquote") {
        const bq = tok as Tokens.Blockquote;
        const lines = wrapLines(stripInlineMd(bq.text), regular, opts.fontSize, maxW - 18);
        const blockH = lines.length * opts.fontSize * 1.45 + 10;
        ensureSpace(blockH + 4);
        page.drawRectangle({ x: margin, y: y - blockH, width: 3, height: blockH, color: accent });
        page.drawRectangle({
          x: margin + 3,
          y: y - blockH,
          width: maxW - 3,
          height: blockH,
          color: rgb(0.965, 0.957, 0.945),
        });
        y -= 6;
        for (const line of lines) {
          y -= opts.fontSize * 1.4;
          page.drawText(line, { x: margin + 14, y, size: opts.fontSize, font: regular, color: muted });
        }
        y -= 10;
        return;
      }
      if (tok.type === "code") {
        const c = tok as Tokens.Code;
        const codeLines = c.text.split(/\r?\n/);
        const sz = Math.max(8, opts.fontSize - 1.5);
        const lineH = sz * 1.4;
        const boxH = codeLines.length * lineH + 14;
        ensureSpace(boxH + 6);
        page.drawRectangle({
          x: margin,
          y: y - boxH,
          width: maxW,
          height: boxH,
          color: rgb(0.945, 0.937, 0.922),
          borderColor: borderCol,
          borderWidth: 0.6,
        });
        y -= 8;
        for (const cl of codeLines) {
          y -= lineH;
          const useMono = !/[^\x20-\x7E]/.test(cl);
          page.drawText(cl, {
            x: margin + 10,
            y,
            size: sz,
            font: useMono ? monoFont : regular,
            color: ink,
          });
        }
        y -= 12;
        return;
      }
      if (tok.type === "table") {
        const tbl = tok as Tokens.Table;
        const colCount = Math.max(1, tbl.header.length);
        const colW = maxW / colCount;
        const sz = Math.max(8.5, opts.fontSize - 0.5);
        const rowH = sz * 2.1;

        ensureSpace(rowH * (tbl.rows.length + 1) + 8);
        // Header row
        page.drawRectangle({
          x: margin,
          y: y - rowH,
          width: maxW,
          height: rowH,
          color: rgb(0.935, 0.925, 0.905),
          borderColor: borderCol,
          borderWidth: 0.6,
        });
        for (let ci = 0; ci < tbl.header.length; ci++) {
          const cellText = stripInlineMd(tbl.header[ci]!.text);
          page.drawText(cellText, {
            x: margin + ci * colW + 6,
            y: y - rowH + 6,
            size: sz,
            font: bold,
            color: ink,
          });
        }
        y -= rowH;

        for (const row of tbl.rows) {
          ensureSpace(rowH);
          page.drawRectangle({
            x: margin,
            y: y - rowH,
            width: maxW,
            height: rowH,
            borderColor: borderCol,
            borderWidth: 0.5,
          });
          for (let ci = 0; ci < row.length; ci++) {
            const cellText = stripInlineMd(row[ci]!.text);
            page.drawText(cellText, {
              x: margin + ci * colW + 6,
              y: y - rowH + 6,
              size: sz,
              font: regular,
              color: ink,
            });
          }
          y -= rowH;
        }
        y -= 8;
        return;
      }
    };

    for (const tok of tokens) {
      renderToken(tok);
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
        vi: `Đã chuyển Markdown sang PDF (${pdfDoc.getPageCount()} trang, hỗ trợ bảng/code/font Việt).`,
        en: `Converted Markdown to PDF (${pdfDoc.getPageCount()} page(s), tables & code blocks styled).`,
      },
      metadata: { pageCount: pdfDoc.getPageCount() },
    };
  },
});
