import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const formsDetectOptionsSchema = z.object({
  dpi: z.number().int().min(72).max(200).default(120).describe("Độ phân giải quét bố cục"),
  minFieldWidthPt: z.number().min(40).max(200).default(80).describe("Chiều rộng ô chữ tối thiểu (pt)"),
});

export type FormsDetectOptions = z.infer<typeof formsDetectOptionsSchema>;

export const formsDetectToolDescriptor = defineToolDescriptor<FormsDetectOptions>({
  manifest: {
    id: "forms.detect",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Nhận diện ô nhập biểu mẫu tự động", en: "Auto-Detect Form Fields" },
    description: {
      vi: "Phân tích đường kẻ, hộp nhập và ô vuông trên PDF phẳng để tự chuyển thành trường AcroForm có thể điền được.",
      en: "Detects rectangular input boxes, underlines, and checkboxes on flat PDFs and converts them into fillable AcroForm fields.",
    },
    keywords: ["detect form", "nhan dien bieu mau", "flat form", "pdf phang", "auto field"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["acrobat", "pdf24"],
  },
  options: formsDetectOptionsSchema,
  defaultOptions: { dpi: 120, minFieldWidthPt: 80 },
});
