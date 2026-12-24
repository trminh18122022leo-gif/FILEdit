import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const searchMultiOptionsSchema = z.object({
  query: z.string().min(1, "Vui lòng nhập từ khóa cần tìm").default("").describe("Từ khóa cần tìm"),
  caseSensitive: z.boolean().default(false).describe("Phân biệt chữ hoa / thường"),
  wholeWord: z.boolean().default(false).describe("Chỉ khớp nguyên từ (Whole word)"),
  diacriticInsensitive: z
    .boolean()
    .default(false)
    .describe("Tìm tiếng Việt không dấu"),
  outputFormat: z.enum(["json", "csv"]).default("json").describe("Định dạng báo cáo kết quả"),
});
export type SearchMultiOptions = z.infer<typeof searchMultiOptionsSchema>;

export const searchMultiToolDescriptor = defineToolDescriptor<SearchMultiOptions>({
  manifest: {
    id: "pdf.search-multi",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Tìm kiếm đa tệp PDF", en: "Multi-PDF Search" },
    description: {
      vi: "Tìm văn bản đồng thời trên hàng loạt tệp PDF có phân biệt hoa/thường, nguyên từ và không dấu tiếng Việt.",
      en: "Search text across multiple PDFs simultaneously with case-sensitive, whole-word, and Vietnamese diacritic options.",
    },
    keywords: ["search multi", "tim kiem nhieu pdf", "tim van ban", "nguyen tu", "whole word", "khong dau"],
    inputs: {
      accept: ["application/pdf"],
      min: 1,
      max: 50,
      maxFreeBatch: 5,
      maxBytesClient: 150 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["acrobat", "readdle", "pdf24"],
  },
  options: searchMultiOptionsSchema,
  defaultOptions: {
    query: "",
    caseSensitive: false,
    wholeWord: false,
    diacriticInsensitive: false,
    outputFormat: "json",
  },
});
