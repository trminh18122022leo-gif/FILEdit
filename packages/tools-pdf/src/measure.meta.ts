import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const pdfMeasureOptionsSchema = z.object({
  mode: z.enum(["distance", "perimeter", "area"]).default("distance").describe("Loại phép đo"),
  pointsJson: z
    .string()
    .default('[{"x":60,"y":120},{"x":260,"y":120}]')
    .describe("Danh sách điểm đo (pt, tính từ góc trên trái) [multiline]"),
  pageNumber: z.number().int().min(1).default(1).describe("Trang đo"),
  scaleRatio: z.number().positive().default(1).describe("Tỷ lệ bản vẽ (vd: 100 cho 1:100)"),
  unit: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm").describe("Đơn vị hiển thị"),
  showGrid: z.boolean().default(true).describe("Hiển thị lưới Grids & Guides"),
  gridSpacingPt: z.number().min(12).max(144).default(36).describe("Khoảng cách lưới (pt)"),
});

export type PdfMeasureOptions = z.infer<typeof pdfMeasureOptionsSchema>;

export const pdfMeasureToolDescriptor = defineToolDescriptor<PdfMeasureOptions>({
  manifest: {
    id: "pdf.measure",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Đo khoảng cách, chu vi & diện tích", en: "PDF Measure & Grids" },
    description: {
      vi: "Đo khoảng cách, chu vi, diện tích có tùy chỉnh tỷ lệ bản vẽ (scale), đơn vị và lớp lưới Grids & Guides.",
      en: "Measure distance, perimeter, and area with custom drawing scale, units, and Grids & Guides overlay.",
    },
    keywords: ["measure", "do khoang cach", "chu vi", "dien tich", "scale", "grids", "guides"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["acrobat", "pdfx"],
  },
  options: pdfMeasureOptionsSchema,
  defaultOptions: {
    mode: "distance",
    pointsJson: '[{"x":60,"y":120},{"x":260,"y":120}]',
    pageNumber: 1,
    scaleRatio: 1,
    unit: "mm",
    showGrid: true,
    gridSpacingPt: 36,
  },
});
