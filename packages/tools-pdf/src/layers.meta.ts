import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const pdfLayersOptionsSchema = z.object({
  action: z.enum(["list", "toggle", "reorder", "print-state", "flatten"]).default("list").describe("Thao tác lớp OCG"),
  layerNames: z.string().default("").describe("Danh sách tên lớp (ngăn cách dấu phẩy)"),
  visible: z.boolean().default(false).describe("Trạng thái bật/tắt hiển thị hoặc in"),
});

export type PdfLayersOptions = z.infer<typeof pdfLayersOptionsSchema>;

export const pdfLayersToolDescriptor = defineToolDescriptor<PdfLayersOptions>({
  manifest: {
    id: "pdf.layers",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Quản lý lớp PDF (Layers / OCG)", en: "PDF Layers (OCG)" },
    description: {
      vi: "Liệt kê lớp Optional Content Group, bật/tắt hiển thị, đổi thứ tự, đổi trạng thái in và làm phẳng lớp.",
      en: "Inspect Optional Content Groups (OCG), toggle visibility, reorder, change print state, and flatten layers.",
    },
    keywords: ["layers", "lop pdf", "ocg", "optional content", "flatten layers"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["acrobat"],
  },
  options: pdfLayersOptionsSchema,
  defaultOptions: { action: "list", layerNames: "", visible: false },
});
