import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const overlayOptionsSchema = z.object({
  layer: z
    .enum(["under", "over"])
    .default("over")
    .describe("Lớp phủ (under: làm nền phía dưới | over: đè lên trên)"),
  repeatMode: z
    .enum(["single-page", "cycle"])
    .default("single-page")
    .describe("Áp dụng trang 1 của tệp phủ (single-page) hoặc lặp xoay vòng (cycle)"),
  opacity: z.number().min(0.1).max(1).default(1).describe("Độ mờ lớp phủ (0.1–1.0)"),
  scaleToFit: z.boolean().default(true).describe("Tự co giãn lớp phủ vừa khít khổ trang đích"),
});
export type OverlayOptions = z.infer<typeof overlayOptionsSchema>;

export const overlayToolDescriptor = defineToolDescriptor<OverlayOptions>({
  manifest: {
    id: "pdf.overlay",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Ghép nền / Giấy tiêu đề", en: "Overlay PDF" },
    description: {
      vi: "Ghép giấy tiêu đề (letterhead) hoặc nền PDF lên trên/dưới từng trang tài liệu chính.",
      en: "Composite a letterhead or background PDF over or under your document pages.",
    },
    keywords: ["overlay", "giay tieu de", "letterhead", "ghep nen pdf", "chong pdf"],
    inputs: { accept: ["application/pdf"], min: 2, max: 2, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdf24", "acrobat"],
  },
  options: overlayOptionsSchema,
  defaultOptions: { layer: "over", repeatMode: "single-page", opacity: 1, scaleToFit: true },
});
