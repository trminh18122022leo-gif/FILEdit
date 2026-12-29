import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const signVerifyOptionsSchema = z.object({
  checkOnlineRevocation: z
    .boolean()
    .default(false)
    .describe("Kiểm tra thu hồi CRL/OCSP & eIDAS trực tuyến (mặc định tắt — 100% offline)"),
});

export type SignVerifyOptions = z.infer<typeof signVerifyOptionsSchema>;

export const signVerifyToolDescriptor = defineToolDescriptor<SignVerifyOptions>({
  manifest: {
    id: "sign.verify",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "sign",
    name: { vi: "Xác minh chữ ký số PDF", en: "Verify Digital Signature" },
    description: {
      vi: "Kiểm tra tính toàn vẹn /ByteRange, digest PKCS#7, chữ ký số RSA và phát hiện mọi chỉnh sửa sau khi ký. Xuất báo cáo PDF.",
      en: "Verifies /ByteRange integrity, PKCS#7 digest, RSA signature, and post-sign tampering; exports a PDF verification report.",
    },
    keywords: ["verify signature", "xac minh chu ky", "pkcs7", "crl", "ocsp", "eidas"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["acrobat", "pdf24"],
  },
  options: signVerifyOptionsSchema,
  defaultOptions: { checkOnlineRevocation: false },
});
