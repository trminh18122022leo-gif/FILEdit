import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const photoCollageOptionsSchema = z.object({
  mode: z
    .enum(["grid", "id-3x4", "id-4x6"])
    .default("grid")
    .describe("Chế độ (grid: ghép 1–30 ảnh | id-3x4: ảnh thẻ 3×4 cm | id-4x6: ảnh thẻ 4×6 cm)"),
  pageSize: z.enum(["A4", "Letter", "4x6in"]).default("A4").describe("Khổ giấy in"),
  columns: z.number().int().min(1).max(6).default(2).describe("Số cột (chế độ grid)"),
  rows: z.number().int().min(1).max(6).default(2).describe("Số hàng (chế độ grid)"),
  spacingMm: z.number().min(0).max(20).default(4).describe("Khoảng cách giữa các ảnh (mm)"),
  drawCutMarks: z.boolean().default(true).describe("Vẽ vạch cắt quanh từng ảnh (hữu ích cho ảnh thẻ)"),
  copiesPerPhoto: z.number().int().min(1).max(24).default(4).describe("Số bản lặp cho mỗi ảnh thẻ"),
});
export type PhotoCollageOptions = z.infer<typeof photoCollageOptionsSchema>;

export const photoCollageToolDescriptor = defineToolDescriptor<PhotoCollageOptions>({
  manifest: {
    id: "pdf.photo-collage",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Ghép ảnh & In ảnh thẻ 3×4 / 4×6", en: "Photo Collage & ID Photos" },
    description: {
      vi: "Ghép 1–30 ảnh vào trang in hoặc dàn trang ảnh thẻ 3×4 / 4×6 cm đúng kích thước có vạch cắt.",
      en: "Arrange 1–30 photos into print grids or exact-size 3×4 / 4×6 cm ID photo sheets with cut marks.",
    },
    keywords: ["photo collage", "ghep anh", "anh the", "3x4", "4x6", "vach cat"],
    inputs: {
      accept: ["image/jpeg", "image/png", "image/webp"],
      min: 1,
      max: 30,
      maxFreeBatch: 5,
      maxBytesClient: 120 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdf24"],
  },
  options: photoCollageOptionsSchema,
  defaultOptions: {
    mode: "grid",
    pageSize: "A4",
    columns: 2,
    rows: 2,
    spacingMm: 4,
    drawCutMarks: true,
    copiesPerPhoto: 4,
  },
});
