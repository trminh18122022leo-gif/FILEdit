import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const ocrSearchableOptionsSchema = z.object({
  languages: z.string().default("vie+eng").describe("Ngôn ngữ OCR (ví dụ: vie, eng, vie+eng)"),
  mode: z.enum(["basic", "advanced"]).default("advanced").describe("Chế độ Cơ bản / Nâng cao (tiền xử lý deskew + tương phản)"),
  forceOcr: z.boolean().default(false).describe("Force OCR: ghi đè lớp văn bản cũ bị sai ngôn ngữ/hỏng font"),
  dpi: z.number().int().min(150).max(350).default(240).describe("DPI rasterize trước OCR"),
  fixArchaicChars: z.boolean().default(true).describe("Sửa ký tự cổ/Fraktur (ſ→s, ı→i)"),
});

export type OcrSearchableOptions = z.infer<typeof ocrSearchableOptionsSchema>;

export const ocrSearchableToolDescriptor = defineToolDescriptor<OcrSearchableOptions>({
  manifest: {
    id: "ocr.searchable",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "ocr",
    name: { vi: "OCR tiếng Việt & Đa ngôn ngữ", en: "Searchable PDF OCR" },
    description: {
      vi: "Chạy Tesseract.js (vie+eng) cục bộ tạo lớp chữ vô hình tìm kiếm được; hỗ trợ Force OCR & tự phát hiện OCR sai ngôn ngữ.",
      en: "Local Tesseract.js OCR (vie+eng) embedding an invisible searchable text layer, Force OCR, and wrong-language detection.",
    },
    keywords: ["ocr", "nhan dang chu", "tieng viet", "tesseract", "force ocr", "searchable pdf"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 200 },
    parity: ["acrobat", "pdf24", "ilovepdf"],
  },
  options: ocrSearchableOptionsSchema,
  defaultOptions: {
    languages: "vie+eng",
    mode: "advanced",
    forceOcr: false,
    dpi: 240,
    fixArchaicChars: true,
  },
});
