import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const img2pdfOptionsSchema = z.object({
  pageSize: z
    .enum(["fit", "A4", "A3", "A5", "Letter"])
    .default("A4")
    .describe("Khổ giấy đích (fit: vừa đúng kích thước ảnh)"),
  orientation: z
    .enum(["auto", "portrait", "landscape"])
    .default("auto")
    .describe("Hướng trang"),
  marginMm: z.number().min(0).max(40).default(8).describe("Lề giấy (mm)"),
  combineFilesFirst: z
    .boolean()
    .default(true)
    .describe("Gộp tất cả ảnh thành 1 tệp PDF duy nhất (Combine files first)"),
});
export type Img2PdfOptions = z.infer<typeof img2pdfOptionsSchema>;

export const img2pdfToolDescriptor = defineToolDescriptor<Img2PdfOptions>({
  manifest: {
    id: "convert.img2pdf",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "Ảnh → PDF", en: "Images to PDF" },
    description: {
      vi: "Chuyển JPG, PNG, WEBP, SVG sang PDF với tùy chọn khổ giấy, hướng, lề và Combine files first.",
      en: "Convert JPG, PNG, WEBP, or SVG images to PDF with paper size, orientation, margin, and combine options.",
    },
    keywords: ["img2pdf", "anh sang pdf", "jpg to pdf", "png to pdf", "webp to pdf", "combine files first"],
    inputs: {
      accept: ["image/jpeg", "image/png", "image/webp", "image/svg+xml"],
      min: 1,
      max: 50,
      maxFreeBatch: 5,
      maxBytesClient: 120 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf", "convertio", "pdf24", "acrobat", "pdfx"],
  },
  options: img2pdfOptionsSchema,
  defaultOptions: { pageSize: "A4", orientation: "auto", marginMm: 8, combineFilesFirst: true },
});
