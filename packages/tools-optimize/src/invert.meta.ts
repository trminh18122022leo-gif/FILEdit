import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const invertOptionsSchema = z.object({
  dpi: z.number().int().min(72).max(240).default(120).describe("Độ phân giải DPI (72–240)"),
});
export type InvertOptions = z.infer<typeof invertOptionsSchema>;

export const invertToolDescriptor = defineToolDescriptor<InvertOptions>({
  manifest: {
    id: "optimize.invert",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Đảo màu đọc ban đêm (Dark Mode)", en: "Invert Colors (Night Mode)" },
    description: {
      vi: "Đảo ngược màu nền sáng thành nền tối dịu mắt để đọc PDF ban đêm.",
      en: "Invert PDF page colors into a dark background for comfortable night reading.",
    },
    keywords: ["invert", "dao mau", "dark mode pdf", "doc ban dem", "nen toi"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["pdf24", "pdfx"],
  },
  options: invertOptionsSchema,
  defaultOptions: { dpi: 120 },
});
