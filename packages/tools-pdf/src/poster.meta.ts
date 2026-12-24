import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const posterOptionsSchema = z.object({
  cols: z.number().int().min(1).max(8).default(2).describe("Số cột tấm in ngang"),
  rows: z.number().int().min(1).max(8).default(2).describe("Số hàng tấm in dọc"),
  overlapMm: z.number().min(0).max(40).default(10).describe("Vùng chồng mí để dán (mm)"),
  paperSize: z.enum(["A4", "A3", "Letter"]).default("A4").describe("Khổ giấy mỗi tấm"),
  drawCutMarks: z.boolean().default(true).describe("Vẽ đường căn chỉnh / cắt ghép"),
});
export type PosterOptions = z.infer<typeof posterOptionsSchema>;

export const posterToolDescriptor = defineToolDescriptor<PosterOptions>({
  manifest: {
    id: "pdf.poster",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "In ghép Poster (Có Overlap)", en: "Poster Tiling" },
    description: {
      vi: "Phóng to và chia trang PDF thành nhiều tấm A4/A3 có vùng chồng mí (overlap) và vạch căn chỉnh để dán.",
      en: "Tile PDF pages across multiple sheets with overlap margin and alignment cut marks.",
    },
    keywords: ["poster", "in ghep tam", "overlap", "chong mi", "ap phich", "tile pdf"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["acrobat", "pdf24"],
  },
  options: posterOptionsSchema,
  defaultOptions: { cols: 2, rows: 2, overlapMm: 10, paperSize: "A4", drawCutMarks: true },
});
