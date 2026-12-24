import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const repairOptionsSchema = z.object({
  aggressiveRebuild: z
    .boolean()
    .default(true)
    .describe("Tự động tái dựng bảng xref / Catalog / Pages khi tệp bị cắt cụt"),
});
export type RepairOptions = z.infer<typeof repairOptionsSchema>;

export const repairToolDescriptor = defineToolDescriptor<RepairOptions>({
  manifest: {
    id: "optimize.repair",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Khôi phục PDF hỏng (Repair)", en: "Repair Corrupted PDF" },
    description: {
      vi: "Sửa lỗi bảng xref, tái dựng cấu trúc Catalog/Pages và phục hồi tệp PDF bị hỏng hoặc cắt cụt ngay trên máy.",
      en: "Rebuild broken xref tables, reconstruct missing Catalog/Pages, and recover truncated PDF files locally.",
    },
    keywords: ["repair pdf", "sua pdf hong", "khoi phuc xref", "damaged pdf", "fix pdf"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf", "pdf24", "acrobat"],
  },
  options: repairOptionsSchema,
  defaultOptions: { aggressiveRebuild: true },
});
