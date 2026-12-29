import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const smartRedactOptionsSchema = z.object({
  preset: z
    .enum(["kyc-vn", "all", "vietnam", "international", "custom"])
    .default("kyc-vn")
    .describe("Bộ quy tắc quét (mặc định: Che CCCD & Hồ sơ KYC)"),
  scanOnly: z.boolean().default(false).describe("Chỉ quét & liệt kê để duyệt (chưa xóa)"),
  scrubMetadata: z.boolean().default(true).describe("Xóa sạch siêu dữ liệu sau khi che"),
});

export type SmartRedactOptions = z.infer<typeof smartRedactOptionsSchema>;

export const smartRedactToolDescriptor = defineToolDescriptor<SmartRedactOptions>({
  manifest: {
    id: "security.smart-redact",
    version: "0.6.0",
    status: "beta",
    tier: "pro",
    category: "security",
    name: { vi: "Smart Redact — Che CCCD & Hồ sơ KYC", en: "Smart Redact (VN & Intl PII)" },
    description: {
      vi: "Tự động phát hiện CCCD/CMND, STK, SĐT VN, MST, ngày sinh, địa chỉ, SSN, thẻ tín dụng (Luhn), IBAN (Mod-97), Email và che vĩnh viễn.",
      en: "Auto-detects VN CCCD/CMND, bank accounts, phones, tax IDs, DOB, addresses, SSN, Luhn cards, IBANs, and emails for permanent redaction.",
    },
    keywords: ["smart redact", "che cccd", "kyc", "pii", "iban", "luhn", "mst", "stk"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 160 },
    parity: ["acrobat", "ilovepdf"],
  },
  options: smartRedactOptionsSchema,
  defaultOptions: { preset: "kyc-vn", scanOnly: false, scrubMetadata: true },
});
