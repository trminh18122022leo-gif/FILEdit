import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const printWizardOptionsSchema = z.object({
  reverseEvenPages: z
    .boolean()
    .default(true)
    .describe("Đảo ngược thứ tự bước 2 (trang chẵn) để úp xấp giấy in ngay"),
  padOddTotal: z
    .boolean()
    .default(true)
    .describe("Thêm 1 trang trắng vào cuối bước 2 nếu tổng số trang là số lẻ"),
});
export type PrintWizardOptions = z.infer<typeof printWizardOptionsSchema>;

export const printWizardToolDescriptor = defineToolDescriptor<PrintWizardOptions>({
  manifest: {
    id: "pdf.print-wizard",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Trợ lý In 2 mặt thủ công", en: "Manual Duplex Print Wizard" },
    description: {
      vi: "Chia PDF thành 2 bước in trang lẻ / trang chẵn kèm hướng dẫn lật giấy cho máy in 1 mặt.",
      en: "Split PDF into Odd and Even step files for manual 2-sided printing on single-sided printers.",
    },
    keywords: ["in 2 mat", "print wizard", "duplex thu cong", "chan le", "odd even"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24", "acrobat"],
  },
  options: printWizardOptionsSchema,
  defaultOptions: { reverseEvenPages: true, padOddTotal: true },
});
