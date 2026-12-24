import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const grayscaleOptionsSchema = z.object({
  dpi: z.number().int().min(72).max(300).default(150).describe("Độ phân giải DPI (72–300)"),
});
export type GrayscaleOptions = z.infer<typeof grayscaleOptionsSchema>;

export const grayscaleToolDescriptor = defineToolDescriptor<GrayscaleOptions>({
  manifest: {
    id: "optimize.grayscale",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Chuyển thang xám 8-bit (Grayscale)", en: "Grayscale 8-bit PDF" },
    description: {
      vi: "Chuyển đổi PDF màu sang thang xám chuẩn /DeviceGray 8-bit thực thụ giúp giảm dung lượng và in rõ nét.",
      en: "Convert color PDF pages into genuine 8-bit /DeviceGray streams.",
    },
    keywords: ["grayscale", "thang xam", "8-bit", "den trang", "in den trang", "devicegray"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["pdf24", "acrobat"],
  },
  options: grayscaleOptionsSchema,
  defaultOptions: { dpi: 150 },
});
