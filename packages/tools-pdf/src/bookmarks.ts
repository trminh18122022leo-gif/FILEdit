import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { bookmarksOptionsSchema, bookmarksToolDescriptor, type BookmarksOptions } from "./bookmarks.meta";
import {
  checkAborted,
  clearOutlines,
  getPdfOutlines,
  insertClickableTocPage,
  parseBookmarksSpec,
  sanitizeBaseName,
  setOutlines,
} from "./shared";

export { bookmarksOptionsSchema, type BookmarksOptions } from "./bookmarks.meta";

export const bookmarksPdfPlugin = defineTool<BookmarksOptions>({
  ...bookmarksToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = bookmarksOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const base = sanitizeBaseName(ref.name);

    if (opts.action === "inspect") {
      const existing = await getPdfOutlines(bytes);
      const textLines = existing.map((it) => `${it.level}|${it.title}|${it.pageNumber}`);
      const jsonRef = await ctx.files.put(
        `${base}-bookmarks.json`,
        "application/json",
        new TextEncoder().encode(JSON.stringify(existing, null, 2))
      );
      return {
        outputs: [jsonRef],
        summary: {
          vi: `Tìm thấy ${existing.length} dấu trang trong tài liệu.`,
          en: `Found ${existing.length} bookmark(s) in document.`,
        },
        metadata: { bookmarks: existing, spec: textLines.join("\n") },
      };
    }

    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    if (opts.action === "clear") {
      clearOutlines(pdfDoc);
      const outBytes = await pdfDoc.save();
      const outRef = await ctx.files.put(`${base}-no-bookmarks.pdf`, "application/pdf", outBytes);
      return {
        outputs: [outRef],
        summary: { vi: "Đã xóa sạch cây dấu trang.", en: "Cleared all bookmarks." },
        metadata: { bookmarkCount: 0, tocPagesInserted: 0 },
      };
    }

    // action === "set"
    const origCount = pdfDoc.getPageCount();
    const items = parseBookmarksSpec(opts.bookmarksSpec, origCount);
    if (items.length === 0) {
      throw new Error("Vui lòng nhập ít nhất 1 dòng dấu trang (ví dụ: 1|Chương 1|1).");
    }

    let tocPagesInserted = 0;
    if (opts.insertTocPage) {
      ctx.progress({ percent: 40, message: "Đang chèn trang Mục lục bấm được..." });
      tocPagesInserted = await insertClickableTocPage(pdfDoc, items, opts.tocTitle);
    }

    // Shift outline target pages by inserted TOC pages
    const shifted = items.map((it) => ({
      ...it,
      pageNumber: it.pageNumber + tocPagesInserted,
    }));
    setOutlines(pdfDoc, shifted);

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(`${base}-bookmarked.pdf`, "application/pdf", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã ghi ${items.length} dấu trang Unicode${tocPagesInserted > 0 ? ` và chèn ${tocPagesInserted} trang Mục lục bấm được` : ""}.`,
        en: `Saved ${items.length} Unicode bookmark(s)${tocPagesInserted > 0 ? ` and inserted ${tocPagesInserted} clickable TOC page(s)` : ""}.`,
      },
      metadata: {
        bookmarkCount: items.length,
        tocPagesInserted,
        totalPages: pdfDoc.getPageCount(),
      },
    };
  },
});
