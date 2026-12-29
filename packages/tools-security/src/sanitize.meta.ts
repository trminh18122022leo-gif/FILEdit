import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const sanitizeOptionsSchema = z.object({
  removeMetadata: z.boolean().default(true).describe("Xóa siêu dữ liệu Info / XMP"),
  removeAttachments: z.boolean().default(true).describe("Xóa tệp đính kèm nhúng"),
  removeJavaScript: z.boolean().default(true).describe("Xóa JavaScript / OpenAction / AA"),
  removeAnnotations: z.boolean().default(true).describe("Xóa chú thích / ghi chú ẩn"),
  removeBookmarks: z.boolean().default(false).describe("Xóa cây dấu trang"),
  flattenForms: z.boolean().default(true).describe("Làm phẳng trường biểu mẫu"),
});

export type SanitizeOptions = z.infer<typeof sanitizeOptionsSchema>;

export const sanitizeToolDescriptor = defineToolDescriptor<SanitizeOptions>({
  manifest: {
    id: "security.sanitize",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "security",
    name: { vi: "Khử sạch dữ liệu ẩn PDF (Sanitize)", en: "Sanitize PDF" },
    description: {
      vi: "Xóa metadata, tệp đính kèm, JavaScript nhúng, lịch sử sửa tăng dần, ghi chú & form ẩn.",
      en: "Remove hidden metadata, embedded attachments, JavaScript actions, incremental updates, comments, and forms.",
    },
    keywords: ["sanitize", "khu sach", "xoa js", "xoa dinh kem", "remove metadata", "hidden data"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["acrobat", "pdf24"],
  },
  options: sanitizeOptionsSchema,
  defaultOptions: {
    removeMetadata: true,
    removeAttachments: true,
    removeJavaScript: true,
    removeAnnotations: true,
    removeBookmarks: false,
    flattenForms: true,
  },
});
