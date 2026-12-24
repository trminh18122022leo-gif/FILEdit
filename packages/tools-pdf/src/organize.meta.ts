import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const organizeOptionsSchema = z.object({
  pageSpec: z
    .string()
    .default("")
    .describe("Thứ tự trang (ví dụ: 3, 1:90, 2, 1 — thêm :90/:180/:270 để xoay từng trang; để trống giữ nguyên)"),
});
export type OrganizeOptions = z.infer<typeof organizeOptionsSchema>;

export const organizeToolDescriptor = defineToolDescriptor<OrganizeOptions>({
  manifest: {
    id: "pdf.organize",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Sắp xếp trang PDF", en: "Organize PDF Pages" },
    description: {
      vi: "Đổi thứ tự, nhân bản, xóa và xoay từng trang PDF linh hoạt ngay trên máy.",
      en: "Reorder, duplicate, delete, and rotate individual PDF pages locally.",
    },
    keywords: ["sap xep trang", "organize pdf", "dao thu tu", "nhan ban trang", "xoay tung trang"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"],
  },
  options: organizeOptionsSchema,
  defaultOptions: { pageSpec: "" },
});
