import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const signSimpleOptionsSchema = z.object({
  signerName: z.string().default("Nguyễn Văn An").describe("Tên chữ ký gõ tay (khi không tải ảnh chữ ký)"),
  signatureDataUrl: z
    .string()
    .default("")
    .describe("Ảnh chữ ký vẽ tay / đã lưu cục bộ (PNG data URL)"),
  pageNumber: z.number().int().min(0).default(0).describe("Số trang đặt chữ ký (0 = trang cuối)"),
  xPercent: z.number().min(0).max(95).default(62).describe("Vị trí ngang X (%)"),
  yPercent: z.number().min(0).max(95).default(12).describe("Vị trí dọc Y tính từ đáy trang (%)"),
  widthPercent: z.number().min(5).max(60).default(24).describe("Chiều rộng chữ ký (%)"),
  includeDate: z.boolean().default(true).describe("Ghi kèm ngày ký bên dưới chữ ký"),
});
export type SignSimpleOptions = z.infer<typeof signSimpleOptionsSchema>;

export const signSimpleToolDescriptor = defineToolDescriptor<SignSimpleOptions>({
  manifest: {
    id: "sign.simple",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "sign",
    name: { vi: "Ký tay / Chữ ký ảnh (SES)", en: "Simple Signature" },
    description: {
      vi: "Vẽ tay, gõ tên chữ ký hoặc chèn ảnh chữ ký trong suốt PNG lên PDF, lưu bộ chữ ký ngay trên máy.",
      en: "Draw, type, or upload a transparent PNG signature onto PDF pages locally.",
    },
    keywords: ["sign simple", "ky tay pdf", "chen chu ky", "chu ky anh", "ses"],
    inputs: {
      accept: ["application/pdf", "image/png"],
      min: 1,
      max: 2,
      maxBytesClient: 120 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"],
  },
  options: signSimpleOptionsSchema,
  defaultOptions: {
    signerName: "Nguyễn Văn An",
    signatureDataUrl: "",
    pageNumber: 0,
    xPercent: 62,
    yPercent: 12,
    widthPercent: 24,
    includeDate: true,
  },
});
