import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const removePagesOptionsSchema = z.object({
  pages: z.string().default("1").describe("Các trang cần xóa (ví dụ: 2, 4-5)"),
});
export type RemovePagesOptions = z.infer<typeof removePagesOptionsSchema>;

export const removePagesToolDescriptor = defineToolDescriptor<RemovePagesOptions>({
  manifest: {
    id: "pdf.remove-pages",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Xóa trang PDF", en: "Remove Pages" },
    description: {
      vi: "Loại bỏ nhanh các trang không cần thiết khỏi tệp PDF ngay trên máy.",
      en: "Delete unwanted pages from a PDF locally.",
    },
    keywords: ["xoa trang", "remove pages", "delete page", "bo trang pdf"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx"],
  },
  options: removePagesOptionsSchema,
  defaultOptions: { pages: "1" },
});
