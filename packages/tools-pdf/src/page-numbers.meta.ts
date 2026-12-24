import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const pageNumbersOptionsSchema = z.object({
  style: z
    .enum(["arabic", "roman-lower", "roman-upper", "alpha-lower", "alpha-upper", "bates"])
    .default("arabic")
    .describe("Kiểu đánh số (1,2,3 | i,ii | I,II | a,b | A,B | Bates)"),
  format: z
    .string()
    .default("{num} / {total}")
    .describe("Mẫu hiển thị ({num}: số trang, {total}: tổng số trang)"),
  position: z
    .enum(["bottom-center", "bottom-left", "bottom-right", "top-center", "top-left", "top-right"])
    .default("bottom-center")
    .describe("Vị trí đặt số trang"),
  startNumber: z.number().int().min(1).default(1).describe("Số bắt đầu"),
  startPage: z.number().int().min(1).default(1).describe("Từ trang thứ"),
  endPage: z.number().int().min(0).default(0).describe("Đến trang thứ (0 = trang cuối)"),
  batesPrefix: z.string().default("FD-").describe("Tiền tố Bates"),
  batesSuffix: z.string().default("").describe("Hậu tố Bates"),
  batesDigits: z.number().int().min(2).max(10).default(6).describe("Số chữ số Bates"),
  fontSize: z.number().min(6).max(36).default(10).describe("Cỡ chữ (pt)"),
  marginMm: z.number().min(3).max(40).default(10).describe("Lề cách mép giấy (mm)"),
});
export type PageNumbersOptions = z.infer<typeof pageNumbersOptionsSchema>;

export const pageNumbersToolDescriptor = defineToolDescriptor<PageNumbersOptions>({
  manifest: {
    id: "pdf.page-numbers",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Đánh số trang & Bates", en: "Page Numbers & Bates" },
    description: {
      vi: "Đánh số thường, số La Mã (i/I), chữ cái (a/A) hoặc đánh số Bates (tiền tố/hậu tố/số chữ số) với tùy chọn dải trang.",
      en: "Add Arabic, Roman (i/I), alphabetical (a/A), or Bates numbering with page range options.",
    },
    keywords: ["danh so trang", "page numbers", "la ma", "roman", "bates numbering", "tong trang"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx"],
  },
  options: pageNumbersOptionsSchema,
  defaultOptions: {
    style: "arabic",
    format: "{num} / {total}",
    position: "bottom-center",
    startNumber: 1,
    startPage: 1,
    endPage: 0,
    batesPrefix: "FD-",
    batesSuffix: "",
    batesDigits: 6,
    fontSize: 10,
    marginMm: 10,
  },
});
