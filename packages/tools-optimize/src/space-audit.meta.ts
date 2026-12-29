import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const spaceAuditOptionsSchema = z.object({
  unembedUnusedFonts: z.boolean().default(false).describe("Gỡ bỏ font nhúng không còn tham chiếu"),
});
export type SpaceAuditOptions = z.infer<typeof spaceAuditOptionsSchema>;

export const spaceAuditToolDescriptor = defineToolDescriptor<SpaceAuditOptions>({
  manifest: {
    id: "optimize.space-audit",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Phân tích dung lượng PDF & Gỡ font", en: "PDF Space Audit & Unembed Fonts" },
    description: {
      vi: "Biểu đồ thống kê ảnh, font, stream, metadata, form chiếm bao nhiêu %/MB và gỡ font không sử dụng.",
      en: "Breaks down PDF byte usage by images, fonts, streams, metadata, and forms with optional unused-font unembedding.",
    },
    keywords: ["space audit", "phan tich dung luong", "unembed font", "audit pdf"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["acrobat", "pdf24"],
  },
  options: spaceAuditOptionsSchema,
  defaultOptions: { unembedUnusedFonts: false },
});
