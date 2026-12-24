import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const flattenOptionsSchema = z.object({
  flattenForms: z.boolean().default(true).describe("Làm phẳng trường biểu mẫu (AcroForm)"),
  removeAnnotations: z.boolean().default(true).describe("Loại bỏ ghi chú / chú thích tương tác"),
  keepLinks: z.boolean().default(true).describe("Giữ lại liên kết bấm được (Link annotations)"),
});
export type FlattenOptions = z.infer<typeof flattenOptionsSchema>;

export const flattenToolDescriptor = defineToolDescriptor<FlattenOptions>({
  manifest: {
    id: "pdf.flatten",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Làm phẳng Form & Chú thích", en: "Flatten PDF" },
    description: {
      vi: "Chuyển biểu mẫu AcroForm và chú thích tương tác thành nội dung tĩnh không thể sửa.",
      en: "Flatten interactive AcroForm fields and annotations into static page content.",
    },
    keywords: ["flatten", "lam phang", "khoa form", "acroform", "chú thich"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24", "acrobat", "pdfx"],
  },
  options: flattenOptionsSchema,
  defaultOptions: { flattenForms: true, removeAnnotations: true, keepLinks: true },
});
