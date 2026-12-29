import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const compressOptionsSchema = z.object({
  level: z.enum(["extreme", "recommended", "light"]).default("recommended").describe("Mức nén (Cực đại / Khuyến nghị / Nhẹ)"),
  targetSizeMB: z.number().min(0).max(500).default(0).describe("Mục tiêu dung lượng MB (0 = theo mức nén)"),
});
export type CompressOptions = z.infer<typeof compressOptionsSchema>;

export const compressToolDescriptor = defineToolDescriptor<CompressOptions>({
  manifest: {
    id: "optimize.compress",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Nén PDF thông minh (3 mức / mục tiêu MB)", en: "Compress PDF" },
    description: {
      vi: "Nén PDF 3 mức (Cực đại / Khuyến nghị / Nhẹ) hoặc tự tìm tham số tối ưu để đạt đúng dung lượng mục tiêu X MB.",
      en: "Compress PDF in 3 levels (Extreme / Recommended / Light) or target an exact MB size ceiling.",
    },
    keywords: ["compress", "nen pdf", "giam dung luong", "reduce size", "target mb"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 160 },
    parity: ["ilovepdf", "pdf24", "acrobat"],
  },
  options: compressOptionsSchema,
  defaultOptions: { level: "recommended", targetSizeMB: 0 },
});
