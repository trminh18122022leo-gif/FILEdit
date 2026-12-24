import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const rasterizeOptionsSchema = z.object({
  dpi: z.number().int().min(72).max(300).default(150).describe("Độ phân giải DPI (72–300)"),
  format: z.enum(["jpeg", "png"]).default("jpeg").describe("Định dạng ảnh nhúng (jpeg nhẹ hơn, png sắc nét)"),
  quality: z.number().min(0.4).max(1).default(0.86).describe("Chất lượng JPEG (0.4–1.0)"),
});
export type RasterizeOptions = z.infer<typeof rasterizeOptionsSchema>;

export const rasterizeToolDescriptor = defineToolDescriptor<RasterizeOptions>({
  manifest: {
    id: "pdf.rasterize",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Khóa cứng PDF thành ảnh", en: "Rasterize PDF" },
    description: {
      vi: "Biến toàn bộ trang PDF thành ảnh tĩnh để khóa cứng nội dung và ngăn sao chép chữ.",
      en: "Convert every PDF page into a flat raster image to lock layout and prevent text selection.",
    },
    keywords: ["rasterize", "khoa cung pdf", "chuyen trang thanh anh", "chong copy chu"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["pdf24", "acrobat"],
  },
  options: rasterizeOptionsSchema,
  defaultOptions: { dpi: 150, format: "jpeg", quality: 0.86 },
});
