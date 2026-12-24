import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const nupOptionsSchema = z.object({
  pagesPerSheet: z
    .enum(["2", "4", "9", "16"])
    .default("4")
    .describe("Số trang trên 1 mặt giấy (2 / 4 / 9 / 16)"),
  combineFilesFirst: z
    .boolean()
    .default(true)
    .describe("Gộp tất cả tệp đầu vào trước khi dàn N-up"),
  paperSize: z.enum(["A4", "A3", "Letter"]).default("A4").describe("Khổ giấy in"),
  orientation: z
    .enum(["auto", "portrait", "landscape"])
    .default("auto")
    .describe("Hướng mặt giấy in"),
  marginMm: z.number().min(0).max(30).default(8).describe("Lề giấy (mm)"),
  drawBorder: z.boolean().default(true).describe("Vẽ viền mảnh quanh từng trang con"),
});
export type NupOptions = z.infer<typeof nupOptionsSchema>;

export const nupToolDescriptor = defineToolDescriptor<NupOptions>({
  manifest: {
    id: "pdf.nup",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Dàn nhiều trang / 1 mặt (N-up)", en: "N-up PDF" },
    description: {
      vi: "Ghép 2, 4, 9 hoặc 16 trang PDF lên 1 mặt giấy in, hỗ trợ gộp nhiều tệp trước (Combine files first).",
      en: "Impose 2, 4, 9, or 16 PDF pages per sheet with optional Combine files first.",
    },
    keywords: ["nup", "nhieu trang 1 mat", "in tiet kiem giay", "2up", "4up", "combine files first"],
    inputs: {
      accept: ["application/pdf"],
      min: 1,
      max: 50,
      maxFreeBatch: 5,
      maxBytesClient: 120 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdf24", "acrobat"],
  },
  options: nupOptionsSchema,
  defaultOptions: {
    pagesPerSheet: "4",
    combineFilesFirst: true,
    paperSize: "A4",
    orientation: "auto",
    marginMm: 8,
    drawBorder: true,
  },
});
