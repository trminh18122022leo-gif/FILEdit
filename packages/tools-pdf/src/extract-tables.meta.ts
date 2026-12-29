import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const extractTablesOptionsSchema = z.object({
  format: z.enum(["csv", "json", "xlsx"]).default("csv").describe("Định dạng bảng xuất"),
});
export type ExtractTablesOptions = z.infer<typeof extractTablesOptionsSchema>;

export const extractTablesToolDescriptor = defineToolDescriptor<ExtractTablesOptions>({
  manifest: {
    id: "pdf.extract-tables",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "convert",
    name: { vi: "Trích xuất bảng PDF (CSV/Excel)", en: "Extract Tables from PDF" },
    description: {
      vi: "Nhận diện bảng từ tọa độ PDF và xuất sang CSV, JSON hoặc Excel (.xlsx).",
      en: "Detect tabular rows and columns from PDF coordinates and export to CSV, JSON, or Excel (.xlsx).",
    },
    keywords: ["extract tables", "trich xuat bang", "pdf to excel", "csv", "xlsx"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24", "ilovepdf", "acrobat"],
  },
  options: extractTablesOptionsSchema,
  defaultOptions: { format: "csv" },
});
