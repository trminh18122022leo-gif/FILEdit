import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const txt2pdfOptionsSchema = z.object({
  pageSize: z.enum(["A4", "A5", "Letter"]).default("A4").describe("Khổ giấy"),
  fontSize: z.number().min(8).max(20).default(11).describe("Cỡ chữ (pt)"),
  lineHeight: z.number().min(1.1).max(2.2).default(1.5).describe("Giãn dòng"),
  marginMm: z.number().min(6).max(40).default(16).describe("Lề giấy (mm)"),
});
export type Txt2PdfOptions = z.infer<typeof txt2pdfOptionsSchema>;

export const txt2pdfToolDescriptor = defineToolDescriptor<Txt2PdfOptions>({
  manifest: {
    id: "convert.txt2pdf",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "TXT → PDF (Chuẩn Việt)", en: "TXT to PDF" },
    description: {
      vi: "Chuyển tệp văn bản thuần UTF-8 (.txt) sang PDF có phân trang tự động và font tiếng Việt offline.",
      en: "Convert UTF-8 plain text files into paginated PDFs with offline Vietnamese font embedding.",
    },
    keywords: ["txt2pdf", "txt sang pdf", "van ban sang pdf", "text to pdf"],
    inputs: { accept: ["text/plain"], min: 1, max: 1, maxBytesClient: 20 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 48 },
    parity: ["convertio", "pdf24"],
  },
  options: txt2pdfOptionsSchema,
  defaultOptions: { pageSize: "A4", fontSize: 11, lineHeight: 1.5, marginMm: 16 },
});
