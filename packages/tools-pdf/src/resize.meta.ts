import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const resizeOptionsSchema = z.object({
  paperSize: z
    .enum(["A3", "A4", "A5", "Letter", "Legal", "Custom"])
    .default("A4")
    .describe("Khổ giấy đích"),
  orientation: z
    .enum(["auto", "portrait", "landscape"])
    .default("auto")
    .describe("Hướng trang"),
  fitMode: z
    .enum(["contain", "cover", "stretch"])
    .default("contain")
    .describe("Chế độ co giãn nội dung"),
  customWidthMm: z.number().min(30).max(2000).default(210).describe("Chiều rộng tùy chỉnh (mm)"),
  customHeightMm: z.number().min(30).max(2000).default(297).describe("Chiều cao tùy chỉnh (mm)"),
});
export type ResizeOptions = z.infer<typeof resizeOptionsSchema>;

export const resizeToolDescriptor = defineToolDescriptor<ResizeOptions>({
  manifest: {
    id: "pdf.resize",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Đổi khổ giấy PDF", en: "Resize PDF" },
    description: {
      vi: "Đổi kích thước trang PDF sang A3, A4, A5, Letter, Legal hoặc khổ tùy chỉnh (mm).",
      en: "Resize PDF pages to A3, A4, A5, Letter, Legal, or custom millimeter dimensions.",
    },
    keywords: ["doi kho giay", "resize pdf", "a3 a4 a5", "letter", "kich thuoc trang"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat"],
  },
  options: resizeOptionsSchema,
  defaultOptions: {
    paperSize: "A4",
    orientation: "auto",
    fitMode: "contain",
    customWidthMm: 210,
    customHeightMm: 297,
  },
});
