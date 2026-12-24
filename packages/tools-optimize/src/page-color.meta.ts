import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const pageColorOptionsSchema = z.object({
  backgroundColor: z.string().default("#FAF3E0").describe("Màu nền trang mới (mặc định giấy ấm #FAF3E0)"),
  strength: z.number().min(0.1).max(1).default(0.85).describe("Cường độ pha màu nền (0.1–1.0)"),
  dpi: z.number().int().min(72).max(240).default(120).describe("Độ phân giải DPI (72–240)"),
});
export type PageColorOptions = z.infer<typeof pageColorOptionsSchema>;

export const pageColorToolDescriptor = defineToolDescriptor<PageColorOptions>({
  manifest: {
    id: "optimize.page-color",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Đổi màu nền trang PDF", en: "Change Page Background Color" },
    description: {
      vi: "Nhuộm nền trang sang giấy ấm, xanh dịu mắt hoặc màu tùy chọn mà vẫn giữ chữ sắc nét.",
      en: "Tint PDF page backgrounds to warm paper, eye-care green, or custom hex while keeping text crisp.",
    },
    keywords: ["page color", "doi mau nen", "giay am", "eye care", "background color pdf"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["pdf24", "pdfx"],
  },
  options: pageColorOptionsSchema,
  defaultOptions: { backgroundColor: "#FAF3E0", strength: 0.85, dpi: 120 },
});
