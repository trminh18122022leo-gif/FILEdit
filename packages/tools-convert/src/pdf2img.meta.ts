import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const pdf2imgOptionsSchema = z.object({
  format: z
    .enum(["png", "jpeg", "webp", "tiff"])
    .default("png")
    .describe("Định dạng ảnh đầu ra (tiff hỗ trợ gộp đa trang)"),
  dpi: z.number().int().min(72).max(300).default(150).describe("Độ phân giải DPI (72–300)"),
  colorDepth: z
    .enum(["24bit", "8bit", "1bit"])
    .default("24bit")
    .describe("Độ sâu màu (24bit màu | 8bit thang xám | 1bit đen trắng)"),
  quality: z.number().min(0.4).max(1).default(0.9).describe("Chất lượng nén JPG/WEBP (0.4–1.0)"),
  pages: z.string().default("").describe("Khoảng trang tùy chọn (để trống = tất cả)"),
});
export type Pdf2ImgOptions = z.infer<typeof pdf2imgOptionsSchema>;

export const pdf2imgToolDescriptor = defineToolDescriptor<Pdf2ImgOptions>({
  manifest: {
    id: "convert.pdf2img",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "PDF → Ảnh (JPG/PNG/WEBP/TIFF)", en: "PDF to Images" },
    description: {
      vi: "Xuất trang PDF sang JPG, PNG, WEBP hoặc TIFF đa trang, chỉnh DPI và độ sâu màu (24/8/1-bit).",
      en: "Export PDF pages to JPG, PNG, WEBP, or multi-page TIFF with DPI and color depth control.",
    },
    keywords: ["pdf2img", "pdf sang anh", "pdf to jpg", "pdf to png", "pdf to webp", "tiff da trang"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf", "convertio", "pdf24", "acrobat", "pdfx"],
  },
  options: pdf2imgOptionsSchema,
  defaultOptions: { format: "png", dpi: 150, colorDepth: "24bit", quality: 0.9, pages: "" },
});
