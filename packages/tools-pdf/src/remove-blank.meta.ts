import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const removeBlankOptionsSchema = z.object({
  sensitivity: z
    .number()
    .min(0.85)
    .max(1)
    .default(0.9995)
    .describe("Ngưỡng độ nhạy trang trắng (0.85–1.0, càng cao càng khắt khe)"),
  whiteLevel: z
    .number()
    .min(180)
    .max(255)
    .default(245)
    .describe("Ngưỡng sáng của pixel trắng (180–255)"),
  keepAtLeastOne: z.boolean().default(false).describe("Giữ lại ít nhất trang 1 nếu tất cả đều trắng"),
});
export type RemoveBlankOptions = z.infer<typeof removeBlankOptionsSchema>;

export const removeBlankToolDescriptor = defineToolDescriptor<RemoveBlankOptions>({
  manifest: {
    id: "pdf.remove-blank",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Xóa trang trắng tự động", en: "Remove Blank Pages" },
    description: {
      vi: "Tự động phát hiện và loại bỏ các trang trắng hoặc trang scan rỗng theo ngưỡng độ nhạy.",
      en: "Automatically detect and delete blank or empty scanned PDF pages.",
    },
    keywords: ["xoa trang trang", "remove blank", "bo trang trong", "scan trang trang"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdf24", "acrobat"],
  },
  options: removeBlankOptionsSchema,
  defaultOptions: { sensitivity: 0.9995, whiteLevel: 245, keepAtLeastOne: false },
});
