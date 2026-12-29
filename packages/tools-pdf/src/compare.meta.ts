import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const pdfCompareOptionsSchema = z.object({
  mode: z.enum(["both", "text", "pixel"]).default("both").describe("Chế độ so sánh"),
  dpi: z.number().int().min(72).max(150).default(96).describe("Độ phân giải so sánh pixel"),
});

export type PdfCompareOptions = z.infer<typeof pdfCompareOptionsSchema>;

export const pdfCompareToolDescriptor = defineToolDescriptor<PdfCompareOptions>({
  manifest: {
    id: "pdf.compare",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "So sánh 2 tệp PDF", en: "Compare Two PDFs" },
    description: {
      vi: "So sánh văn bản theo trang và chồng lớp điểm ảnh kèm thanh trượt 60fps GPU, xuất báo cáo khác biệt PDF.",
      en: "Compare two PDFs with per-page text diff and pixel overlay slider (60fps GPU), exporting a diff report PDF.",
    },
    keywords: ["compare", "so sanh pdf", "diff", "khac biet", "pixel diff", "text diff"],
    inputs: { accept: ["application/pdf"], min: 2, max: 2, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 160 },
    parity: ["acrobat", "pdf24", "ilovepdf"],
  },
  options: pdfCompareOptionsSchema,
  defaultOptions: { mode: "both", dpi: 96 },
});
