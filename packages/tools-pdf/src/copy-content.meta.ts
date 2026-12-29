import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const pdfCopyContentOptionsSchema = z.object({
  format: z.enum(["markdown", "json", "csv", "docx", "xlsx", "text"]).default("markdown").describe("Định dạng xuất khối nội dung"),
  blockFilter: z.enum(["all", "headings", "paragraphs", "lists", "tables"]).default("all").describe("Lọc loại khối muốn lấy"),
});

export type PdfCopyContentOptions = z.infer<typeof pdfCopyContentOptionsSchema>;

export const pdfCopyContentToolDescriptor = defineToolDescriptor<PdfCopyContentOptions>({
  manifest: {
    id: "pdf.copy-content",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Copy khối nội dung PDF (Word/Excel/MD)", en: "Copy Content from PDF" },
    description: {
      vi: "Chọn & trích xuất trực tiếp đoạn văn, danh sách, tiêu đề, bảng từ PDF sang Word (.docx), Excel (.xlsx), CSV, JSON hoặc Markdown.",
      en: "Extract headings, paragraphs, lists, and tables from PDF to Word (.docx), Excel (.xlsx), CSV, JSON, or Markdown.",
    },
    keywords: ["copy content", "sao chep pdf", "word", "excel", "csv", "json", "markdown", "table"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdf24", "acrobat"],
  },
  options: pdfCopyContentOptionsSchema,
  defaultOptions: { format: "markdown", blockFilter: "all" },
});
