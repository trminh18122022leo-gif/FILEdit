import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const rotateOptionsSchema = z.object({
  angle: z.enum(["90", "180", "270"]).default("90").describe("Góc xoay theo chiều kim đồng hồ (°)"),
  pages: z
    .string()
    .trim()
    .default("all")
    .describe('Trang cần xoay: "all", "1,3", hoặc "1-2"'),
});

export type RotateOptions = z.infer<typeof rotateOptionsSchema>;

export const rotateToolDescriptor = defineToolDescriptor<RotateOptions>({
  manifest: {
    id: "pdf.rotate",
    version: "0.1.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Xoay trang PDF", en: "Rotate PDF" },
    description: {
      vi: "Xoay tất cả hoặc các trang được chọn 90°, 180°, 270° ngay trên thiết bị.",
      en: "Rotate all or selected PDF pages by 90°, 180°, or 270° locally.",
    },
    keywords: ["xoay pdf", "xoay trang", "rotate", "90", "180", "270"],
    inputs: {
      accept: ["application/pdf"],
      min: 1,
      max: 1,
      maxBytesClient: 150 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: {
      offline: true,
      sendsDataOffDevice: false,
      estimatedMemoryMB: 48,
    },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"],
  },
  options: rotateOptionsSchema,
  defaultOptions: {
    angle: "90",
    pages: "all",
  },
});
