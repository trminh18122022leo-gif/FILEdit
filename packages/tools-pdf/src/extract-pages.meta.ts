import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const extractPagesOptionsSchema = z.object({
  pages: z.string().default("1").describe("Các trang cần trích xuất (ví dụ: 1-2, 4)"),
  separateFiles: z.boolean().default(false).describe("Xuất mỗi trang thành 1 tệp PDF riêng"),
});
export type ExtractPagesOptions = z.infer<typeof extractPagesOptionsSchema>;

export const extractPagesToolDescriptor = defineToolDescriptor<ExtractPagesOptions>({
  manifest: {
    id: "pdf.extract-pages",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Trích xuất trang PDF", en: "Extract Pages" },
    description: {
      vi: "Lấy ra các trang chỉ định thành 1 tệp PDF mới hoặc từng tệp riêng lẻ.",
      en: "Extract selected PDF pages into one document or individual files.",
    },
    keywords: ["trich xuat trang", "extract pages", "lay trang pdf", "xuat trang"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx"],
  },
  options: extractPagesOptionsSchema,
  defaultOptions: { pages: "1", separateFiles: false },
});
