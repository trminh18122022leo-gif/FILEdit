import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const toMarkdownOptionsSchema = z.object({
  includePageBreaks: z.boolean().default(true).describe("Chèn phân trang giữa các trang"),
});
export type ToMarkdownOptions = z.infer<typeof toMarkdownOptionsSchema>;

export const toMarkdownToolDescriptor = defineToolDescriptor<ToMarkdownOptions>({
  manifest: {
    id: "pdf.to-markdown",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "Chuyển PDF sang Markdown", en: "PDF to Markdown" },
    description: {
      vi: "Chuyển đổi PDF sang Markdown sạch bảo toàn tiêu đề, danh sách, bảng GFM và dấu tiếng Việt.",
      en: "Convert PDF to clean Markdown preserving headings, lists, GFM tables, and Vietnamese diacritics.",
    },
    keywords: ["pdf to markdown", "pdf2md", "markdown", "trich xuat md", "obsidian", "notion"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24", "ilovepdf"],
  },
  options: toMarkdownOptionsSchema,
  defaultOptions: { includePageBreaks: true },
});
