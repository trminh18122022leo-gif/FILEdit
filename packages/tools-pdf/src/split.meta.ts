import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const splitOptionsSchema = z.object({
  mode: z
    .enum(["range", "bookmark", "blank", "size"])
    .default("range")
    .describe("Chế độ tách (range: khoảng trang | bookmark: dấu trang | blank: trang trắng | size: dung lượng MB)"),
  ranges: z
    .string()
    .default("1-2, 3-end")
    .describe("Khoảng trang khi chọn chế độ range (ví dụ: 1-2, 3-end)"),
  blankThreshold: z
    .number()
    .min(0.85)
    .max(1)
    .default(0.9995)
    .describe("Ngưỡng nhận diện trang trắng phân cách (0.85–1.0)"),
  maxSizeMB: z
    .number()
    .min(0.05)
    .max(500)
    .default(10)
    .describe("Dung lượng tối đa mỗi tệp (MB) khi chọn chế độ size"),
});

export type SplitOptions = z.infer<typeof splitOptionsSchema>;

export const splitToolDescriptor = defineToolDescriptor<SplitOptions>({
  manifest: {
    id: "pdf.split",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Tách PDF (4 chế độ)", en: "Split PDF (4 modes)" },
    description: {
      vi: "Tách PDF theo khoảng trang, theo dấu trang/bookmark, tự cắt tại trang trắng phân cách, hoặc theo dung lượng MB tối đa.",
      en: "Split PDF by page ranges, bookmarks, blank separator pages, or maximum file size in MB.",
    },
    keywords: ["tach pdf", "split", "chia theo dung luong", "bookmark", "trang trang", "cat pdf"],
    inputs: {
      accept: ["application/pdf"],
      min: 1,
      max: 1,
      maxBytesClient: 150 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"],
  },
  options: splitOptionsSchema,
  defaultOptions: { mode: "range", ranges: "1-2, 3-end", blankThreshold: 0.9995, maxSizeMB: 10 },
});
