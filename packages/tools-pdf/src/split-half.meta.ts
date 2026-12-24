import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const splitHalfOptionsSchema = z.object({
  direction: z
    .enum(["vertical", "horizontal"])
    .default("vertical")
    .describe("Hướng cắt đôi (vertical: trái/phải | horizontal: trên/dưới)"),
  readingOrder: z
    .enum(["ltr", "rtl"])
    .default("ltr")
    .describe("Thứ tự đọc trang sau khi cắt (ltr: trái → phải | rtl: phải → trái)"),
  gutterTrimPercent: z
    .number()
    .min(0)
    .max(10)
    .default(0)
    .describe("Cắt bỏ bóng gáy ở giữa (%)"),
});
export type SplitHalfOptions = z.infer<typeof splitHalfOptionsSchema>;

export const splitHalfToolDescriptor = defineToolDescriptor<SplitHalfOptions>({
  manifest: {
    id: "pdf.split-half",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Cắt đôi trang sách scan", en: "Split Pages in Half" },
    description: {
      vi: "Tách đôi trang sách scan 2 mặt ngang/dọc thành từng trang đơn đúng thứ tự đọc.",
      en: "Split scanned 2-up book spreads into single pages in reading order.",
    },
    keywords: ["cat doi trang", "split half", "sach scan 2 mat", "book spread", "tach doi"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24", "acrobat"],
  },
  options: splitHalfOptionsSchema,
  defaultOptions: { direction: "vertical", readingOrder: "ltr", gutterTrimPercent: 0 },
});
