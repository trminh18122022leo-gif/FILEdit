import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const bookmarksOptionsSchema = z.object({
  action: z
    .enum(["set", "inspect", "clear"])
    .default("set")
    .describe("Hành động (set: ghi dấu trang & tạo Mục lục | inspect: xem | clear: xóa sạch)"),
  bookmarksSpec: z
    .string()
    .default("1|Chương 1: Tổng quan|1\n2|Nội dung chi tiết|2\n1|Chương 2: Phụ lục|3")
    .describe("Cây dấu trang (mỗi dòng: cấp|tiêu đề|số trang) [multiline]"),
  insertTocPage: z
    .boolean()
    .default(true)
    .describe("Tự động chèn trang Mục lục bấm được ở đầu tệp PDF"),
  tocTitle: z.string().default("Mục lục").describe("Tiêu đề trang Mục lục"),
});
export type BookmarksOptions = z.infer<typeof bookmarksOptionsSchema>;

export const bookmarksToolDescriptor = defineToolDescriptor<BookmarksOptions>({
  manifest: {
    id: "pdf.bookmarks",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Dấu trang & Mục lục tự động", en: "Bookmarks & Clickable TOC" },
    description: {
      vi: "Xem, thêm, sửa, xóa cây dấu trang Unicode và chèn tự động trang Mục lục bấm được ở đầu tệp.",
      en: "Inspect, edit, or clear Unicode bookmark trees and auto-insert a clickable Table of Contents page.",
    },
    keywords: ["bookmarks", "dau trang", "muc luc", "table of contents", "toc", "outline"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["acrobat", "pdf24", "pdfx", "readdle"],
  },
  options: bookmarksOptionsSchema,
  defaultOptions: {
    action: "set",
    bookmarksSpec: "1|Chương 1: Tổng quan|1\n2|Nội dung chi tiết|2\n1|Chương 2: Phụ lục|3",
    insertTocPage: true,
    tocTitle: "Mục lục",
  },
});
