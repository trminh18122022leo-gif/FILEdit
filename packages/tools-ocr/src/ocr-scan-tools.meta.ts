import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const ocrScanToolsOptionsSchema = z.object({
  autoDeskew: z.boolean().default(true).describe("Tự làm thẳng trang scan nghiêng (deskew)"),
  autoCrop: z.boolean().default(true).describe("Tự cắt viền đen / nền bàn scan"),
  enhanceContrast: z.boolean().default(true).describe("Làm sáng nền & tăng độ sắc nét chữ"),
  dpi: z.number().int().min(120).max(240).default(160).describe("Độ phân giải xử lý"),
});

export type OcrScanToolsOptions = z.infer<typeof ocrScanToolsOptionsSchema>;

export const ocrScanToolsToolDescriptor = defineToolDescriptor<OcrScanToolsOptions>({
  manifest: {
    id: "ocr.scan-tools",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "ocr",
    name: { vi: "Làm đẹp bản scan (Deskew / Cắt nền / WIA)", en: "Scan Tools (Deskew & Enhance)" },
    description: {
      vi: "Tự xoay thẳng trang nghiêng (deskew), cắt viền tối tự động, làm trắng nền scan; hỗ trợ kết nối máy scan WIA trên Desktop.",
      en: "Auto-deskew tilted scans, crop dark borders, whiten background; Windows WIA scanner support on Desktop.",
    },
    keywords: ["scan", "deskew", "dewarp", "cat nen", "lam thang", "wia", "camera scan"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 160 },
    parity: ["pdf24", "acrobat", "readdle"],
  },
  options: ocrScanToolsOptionsSchema,
  defaultOptions: { autoDeskew: true, autoCrop: true, enhanceContrast: true, dpi: 160 },
});
