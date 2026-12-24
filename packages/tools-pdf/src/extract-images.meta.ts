import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const extractImagesOptionsSchema = z.object({
  bundleAsZip: z.boolean().default(false).describe("Nén tất cả ảnh trích xuất vào 1 tệp ZIP"),
  minDimensionPx: z.number().int().min(1).max(2000).default(16).describe("Bỏ qua ảnh nhỏ hơn (px)"),
});
export type ExtractImagesOptions = z.infer<typeof extractImagesOptionsSchema>;

export const extractImagesToolDescriptor = defineToolDescriptor<ExtractImagesOptions>({
  manifest: {
    id: "pdf.extract-images",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Trích xuất ảnh gốc trong PDF", en: "Extract Embedded Images" },
    description: {
      vi: "Lấy lại toàn bộ ảnh gốc JPEG/PNG nhúng bên trong PDF không làm giảm chất lượng.",
      en: "Extract raw embedded JPEG/PNG images from a PDF without quality loss.",
    },
    keywords: ["extract images", "trich xuat anh", "lay anh trong pdf", "anh goc", "pdf images"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx"],
  },
  options: extractImagesOptionsSchema,
  defaultOptions: { bundleAsZip: false, minDimensionPx: 16 },
});
