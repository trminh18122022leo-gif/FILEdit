import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const assembleOptionsSchema = z.object({
  pageOrder: z
    .string()
    .default("")
    .describe("Thứ tự trang tùy chỉnh (JSON: [{fileIndex, pageIndex, rotate}] — để trống ghép hết)"),
  outputName: z.string().default("assembled.pdf").describe("Tên tệp PDF đầu ra"),
});

export type AssembleOptions = z.infer<typeof assembleOptionsSchema>;

export const assembleToolDescriptor = defineToolDescriptor<AssembleOptions>({
  manifest: {
    id: "pdf.assemble",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Bàn lắp ghép PDF & Ảnh", en: "Assemble PDF & Images" },
    description: {
      vi: "Ghép trực quan nhiều loại tệp (PDF, JPG, PNG, WEBP) theo từng trang, xoay và sắp xếp trước khi xuất.",
      en: "Visually assemble mixed PDFs and images page-by-page with ordering and rotation.",
    },
    keywords: ["lap ghep", "assemble", "mix pdf image", "ghep anh pdf", "sap xep trang"],
    inputs: {
      accept: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
      min: 1,
      max: 50,
      maxFreeBatch: 5,
      maxBytesClient: 120 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdf24", "acrobat", "ilovepdf", "readdle"],
  },
  options: assembleOptionsSchema,
  defaultOptions: { pageOrder: "", outputName: "assembled.pdf" },
});
