import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const xps2pdfOptionsSchema = z.object({});
export type Xps2PdfOptions = z.infer<typeof xps2pdfOptionsSchema>;

export const xps2pdfToolDescriptor = defineToolDescriptor<Xps2PdfOptions>({
  manifest: {
    id: "convert.xps2pdf",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "XPS / OXPS → PDF", en: "XPS / OXPS to PDF" },
    description: {
      vi: "Mở và chuyển đổi tài liệu .xps / .oxps (đối trọng trực tiếp PDF X) sang PDF chuẩn tiếng Việt 100% cục bộ, chống Zip Slip.",
      en: "Convert .xps and .oxps documents to Unicode PDFs locally with strict Zip Slip protection.",
    },
    keywords: ["xps", "oxps", "xps2pdf", "xps sang pdf", "pdf x", "microsoft xps"],
    inputs: {
      accept: ["application/vnd.ms-xpsdocument", "application/oxps", "application/zip"],
      min: 1,
      max: 1,
      maxBytesClient: 100 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["pdfx", "pdf24", "convertio"],
  },
  options: xps2pdfOptionsSchema,
  defaultOptions: {},
});
