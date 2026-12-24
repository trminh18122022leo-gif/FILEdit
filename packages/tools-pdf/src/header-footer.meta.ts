import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const headerFooterOptionsSchema = z.object({
  headerLeft: z.string().default("").describe("Đầu trang trái ({NUM}, {CNT}, {DATE}, {NAME})"),
  headerCenter: z.string().default("").describe("Đầu trang giữa"),
  headerRight: z.string().default("{DATE}").describe("Đầu trang phải"),
  footerLeft: z.string().default("{NAME}").describe("Chân trang trái"),
  footerCenter: z.string().default("Trang {NUM} / {CNT}").describe("Chân trang giữa"),
  footerRight: z.string().default("").describe("Chân trang phải"),
  skipFirstPage: z.boolean().default(false).describe("Bỏ qua trang bìa (trang 1)"),
  fontSize: z.number().min(6).max(24).default(9).describe("Cỡ chữ (pt)"),
  marginMm: z.number().min(4).max(40).default(10).describe("Lề mép giấy (mm)"),
});
export type HeaderFooterOptions = z.infer<typeof headerFooterOptionsSchema>;

export const headerFooterToolDescriptor = defineToolDescriptor<HeaderFooterOptions>({
  manifest: {
    id: "pdf.header-footer",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Đầu trang & Chân trang", en: "Header & Footer" },
    description: {
      vi: "Thêm tiêu đề đầu/chân trang chuyên biệt với biến {NUM}, {CNT}, {DATE}, {NAME}, căn trái/giữa/phải.",
      en: "Add dedicated headers and footers with {NUM}, {CNT}, {DATE}, {NAME} placeholders and left/center/right alignment.",
    },
    keywords: ["header footer", "dau trang", "chan trang", "tieu de trang", "num cnt"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["acrobat", "pdf24", "pdfx"],
  },
  options: headerFooterOptionsSchema,
  defaultOptions: {
    headerLeft: "",
    headerCenter: "",
    headerRight: "{DATE}",
    footerLeft: "{NAME}",
    footerCenter: "Trang {NUM} / {CNT}",
    footerRight: "",
    skipFirstPage: false,
    fontSize: 9,
    marginMm: 10,
  },
});
