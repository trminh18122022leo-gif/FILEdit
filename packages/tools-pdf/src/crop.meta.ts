import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const cropOptionsSchema = z.object({
  autoDetectMargins: z
    .boolean()
    .default(true)
    .describe("Tự động phát hiện và cắt bỏ lề trắng"),
  paddingMm: z.number().min(0).max(50).default(4).describe("Khoảng chừa an toàn sau khi tự dò lề (mm)"),
  topMm: z.number().min(0).max(200).default(0).describe("Cắt lề trên thủ công (mm)"),
  rightMm: z.number().min(0).max(200).default(0).describe("Cắt lề phải thủ công (mm)"),
  bottomMm: z.number().min(0).max(200).default(0).describe("Cắt lề dưới thủ công (mm)"),
  leftMm: z.number().min(0).max(200).default(0).describe("Cắt lề trái thủ công (mm)"),
});
export type CropOptions = z.infer<typeof cropOptionsSchema>;

export const cropToolDescriptor = defineToolDescriptor<CropOptions>({
  manifest: {
    id: "pdf.crop",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Cắt lề PDF (Tự dò lề)", en: "Crop PDF" },
    description: {
      vi: "Cắt bỏ viền thừa thủ công hoặc tự động phát hiện lề trắng quanh nội dung.",
      en: "Trim PDF page margins manually or automatically detect white borders.",
    },
    keywords: ["cat le", "crop pdf", "tu do le trang", "trim margins", "vien trang"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdf24", "acrobat", "pdfx"],
  },
  options: cropOptionsSchema,
  defaultOptions: { autoDetectMargins: true, paddingMm: 4, topMm: 0, rightMm: 0, bottomMm: 0, leftMm: 0 },
});
