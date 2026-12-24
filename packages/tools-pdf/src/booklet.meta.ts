import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const bookletOptionsSchema = z.object({
  targetPaper: z.enum(["A4", "A3", "Letter"]).default("A4").describe("Khổ giấy in tờ đôi"),
  gutterMm: z.number().min(0).max(20).default(4).describe("Lề gáy gấp giữa (mm)"),
  drawFoldLine: z.boolean().default(true).describe("Vẽ nét đứt đường gấp giữa"),
});
export type BookletOptions = z.infer<typeof bookletOptionsSchema>;

export const bookletToolDescriptor = defineToolDescriptor<BookletOptions>({
  manifest: {
    id: "pdf.booklet",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Đóng sách / Booklet", en: "Booklet Imposition" },
    description: {
      vi: "Tự động dàn trang in kiểu sách gấp đôi (saddle-stitch), tự bù trang trắng bội số của 4.",
      en: "Automatic saddle-stitch booklet imposition padded to multiples of 4.",
    },
    keywords: ["booklet", "dong sach", "in gap doi", "saddle stitch", "dan trang sach"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24", "acrobat"],
  },
  options: bookletOptionsSchema,
  defaultOptions: { targetPaper: "A4", gutterMm: 4, drawFoldLine: true },
});
