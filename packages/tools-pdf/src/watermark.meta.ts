import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const watermarkOptionsSchema = z.object({
  mode: z.enum(["text", "image"]).default("text").describe("Loại dấu mờ (chữ hoặc ảnh thứ 2)"),
  text: z
    .string()
    .default("MẪU • {name} • {date}")
    .describe("Chữ watermark (hỗ trợ biến {name}, {date}, {time})"),
  fontSize: z.number().min(8).max(160).default(42).describe("Cỡ chữ watermark (pt)"),
  color: z.string().default("#D97757").describe("Màu chữ watermark"),
  opacity: z.number().min(0.05).max(1).default(0.28).describe("Độ mờ (0.05–1.0)"),
  angle: z.number().min(-180).max(180).default(45).describe("Góc xoay (độ)"),
  position: z
    .enum([
      "top-left",
      "top-center",
      "top-right",
      "middle-left",
      "center",
      "middle-right",
      "bottom-left",
      "bottom-center",
      "bottom-right",
      "tile",
    ])
    .default("center")
    .describe("Vị trí lưới 9 ô hoặc phủ lặp (tile)"),
  imageScale: z.number().min(0.05).max(1.5).default(0.35).describe("Tỉ lệ ảnh watermark so với bề ngang trang"),
});
export type WatermarkOptions = z.infer<typeof watermarkOptionsSchema>;

export const watermarkToolDescriptor = defineToolDescriptor<WatermarkOptions>({
  manifest: {
    id: "pdf.watermark",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Đóng dấu mờ (Watermark)", en: "Watermark PDF" },
    description: {
      vi: "Chèn watermark chữ hoặc ảnh, xoay góc, độ mờ, lưới 9 ô và biến động {name}, {date}, {time}.",
      en: "Stamp text or image watermarks with rotation, opacity, 9-grid placement, and dynamic {name}/{date}/{time} tokens.",
    },
    keywords: ["watermark", "dau mo", "dong dau ban quyen", "chu mo", "anh mo", "luoi 9 o"],
    inputs: {
      accept: ["application/pdf", "image/png", "image/jpeg", "image/webp"],
      min: 1,
      max: 2,
      maxBytesClient: 120 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx"],
  },
  options: watermarkOptionsSchema,
  defaultOptions: {
    mode: "text",
    text: "MẪU • {name} • {date}",
    fontSize: 42,
    color: "#D97757",
    opacity: 0.28,
    angle: 45,
    position: "center",
    imageScale: 0.35,
  },
});
