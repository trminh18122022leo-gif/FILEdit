import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const extractTextOptionsSchema = z.object({
  includePageHeaders: z.boolean().default(true).describe("Thêm tiêu đề đánh số trang"),
});
export type ExtractTextOptions = z.infer<typeof extractTextOptionsSchema>;

export const extractTextToolDescriptor = defineToolDescriptor<ExtractTextOptions>({
  manifest: {
    id: "pdf.extract-text",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "Trích xuất văn bản từ PDF", en: "Extract Text from PDF" },
    description: {
      vi: "Trích xuất toàn bộ văn bản UTF-8 tiếng Việt sạch từ PDF.",
      en: "Extract clean UTF-8 Vietnamese text from PDF.",
    },
    keywords: ["extract text", "trich xuat chu", "pdf to txt", "lay van ban"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24", "acrobat"],
  },
  options: extractTextOptionsSchema,
  defaultOptions: { includePageHeaders: true },
});
