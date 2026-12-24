import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const bw1BitOptionsSchema = z.object({
  dpi: z.number().int().min(72).max(300).default(150).describe("Độ phân giải DPI (72–300)"),
  threshold: z.number().int().min(30).max(240).default(165).describe("Ngưỡng nhị phân trắng/đen (30–240)"),
  dither: z
    .enum(["none", "floyd-steinberg", "atkinson"])
    .default("none")
    .describe("Chế độ làm mịn (none sắc nét cho chữ/scan, floyd-steinberg/atkinson cho ảnh)"),
});
export type Bw1BitOptions = z.infer<typeof bw1BitOptionsSchema>;

export const bw1BitToolDescriptor = defineToolDescriptor<Bw1BitOptions>({
  manifest: {
    id: "optimize.bw-1bit",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Đen trắng sắc nét 1-bit (True B&W)", en: "True 1-bit Black & White" },
    description: {
      vi: "Chuyển PDF thành ảnh nhị phân 1-bit (/BitsPerComponent 1) độ tương phản cực cao cho bản in và scan.",
      en: "Convert PDF pages to true 1-bit black-and-white /DeviceGray streams for crisp print & scan output.",
    },
    keywords: ["1-bit", "bw", "den trang sac net", "black and white", "nhi phan", "ban scan"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["pdf24", "acrobat"],
  },
  options: bw1BitOptionsSchema,
  defaultOptions: { dpi: 150, threshold: 165, dither: "none" },
});
