import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const md2pdfOptionsSchema = z.object({
  pageSize: z.enum(["A4", "Letter"]).default("A4").describe("Khổ giấy"),
  fontSize: z.number().min(9).max(16).default(10.5).describe("Cỡ chữ nội dung (pt)"),
  marginMm: z.number().min(8).max(36).default(16).describe("Lề giấy (mm)"),
});
export type Md2PdfOptions = z.infer<typeof md2pdfOptionsSchema>;

export const md2pdfToolDescriptor = defineToolDescriptor<Md2PdfOptions>({
  manifest: {
    id: "convert.md2pdf",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "Markdown → PDF (Bảng & Code)", en: "Markdown to PDF" },
    description: {
      vi: "Chuyển tệp .md sang PDF trình bày đẹp: tiêu đề, danh sách, bảng GFM, code block và dấu tiếng Việt.",
      en: "Convert Markdown (.md) to styled PDF with headings, lists, GFM tables, code blocks, and Vietnamese fonts.",
    },
    keywords: ["md2pdf", "markdown sang pdf", "md to pdf", "bang markdown", "code block"],
    inputs: { accept: ["text/markdown", "text/plain"], min: 1, max: 1, maxBytesClient: 20 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["convertio", "pdf24"],
  },
  options: md2pdfOptionsSchema,
  defaultOptions: { pageSize: "A4", fontSize: 10.5, marginMm: 16 },
});
