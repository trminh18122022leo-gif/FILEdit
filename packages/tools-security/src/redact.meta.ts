import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const redactOptionsSchema = z.object({
  keywords: z.string().default("").describe("Từ khóa cần xóa vĩnh viễn (mỗi dòng hoặc ngăn dấu phẩy) [multiline]"),
  caseSensitive: z.boolean().default(false).describe("Phân biệt chữ HOA / thường"),
  rectsJson: z.string().default("[]").describe("JSON vùng che chữ nhật (pt, top-left) [multiline]"),
  freehandJson: z.string().default("[]").describe("JSON nét vẽ tự do che vĩnh viễn (Freehand) [multiline]"),
  rasterizeAffectedPages: z.boolean().default(true).describe("Rasterize trang bị che để đảm bảo K8 = 0% rò rỉ"),
  scrubMetadata: z.boolean().default(true).describe("Xóa sạch siêu dữ liệu Info / XMP"),
  dpi: z.number().int().min(100).max(240).default(150).describe("DPI render trang đã che"),
});

export type RedactOptions = z.infer<typeof redactOptionsSchema>;

export const redactToolDescriptor = defineToolDescriptor<RedactOptions>({
  manifest: {
    id: "security.redact",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "security",
    name: { vi: "Bôi đen vĩnh viễn (Redact 0% leak)", en: "Permanent Redaction (0% Leak)" },
    description: {
      vi: "Xóa vĩnh viễn văn bản, ảnh nhúng, annotation, form field và metadata dưới vùng chữ nhật hoặc Freehand. Kiểm chứng K8 = 0% rò rỉ.",
      en: "Permanently destroys text, embedded image pixels, annotations, form fields, and metadata under rect or freehand redactions.",
    },
    keywords: ["redact", "che thong tin", "boi den", "xoa vinh vien", "freehand redact", "cccd"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 160 },
    parity: ["acrobat", "pdf24", "ilovepdf"],
  },
  options: redactOptionsSchema,
  defaultOptions: {
    keywords: "",
    caseSensitive: false,
    rectsJson: "[]",
    freehandJson: "[]",
    rasterizeAffectedPages: true,
    scrubMetadata: true,
    dpi: 150,
  },
});
