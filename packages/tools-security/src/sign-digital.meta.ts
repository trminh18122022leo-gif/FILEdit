import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const signDigitalOptionsSchema = z.object({
  p12Base64: z.string().default("").describe("Dữ liệu chứng thư .p12/.pfx base64 (nếu chỉ tải 1 PDF)"),
  password: z.string().default("").describe("Mật khẩu chứng thư .p12/.pfx (chỉ giữ trong RAM)"),
  signerName: z.string().default("").describe("Tên hiển thị người ký"),
  reason: z.string().default("Xác nhận tài liệu hợp lệ").describe("Lý do ký"),
  location: z.string().default("Việt Nam").describe("Địa điểm ký"),
  pageNumber: z.number().int().min(1).default(1).describe("Trang đặt chữ ký trực quan"),
});

export type SignDigitalOptions = z.infer<typeof signDigitalOptionsSchema>;

export const signDigitalToolDescriptor = defineToolDescriptor<SignDigitalOptions>({
  manifest: {
    id: "sign.digital",
    version: "0.6.0",
    status: "beta",
    tier: "pro",
    category: "sign",
    name: { vi: "Ký số PDF chuẩn PKCS#7 (.p12 / .pfx)", en: "Digital Signature (PKCS#7)" },
    description: {
      vi: "Ký số PKCS#7 detached bằng chứng thư .p12/.pfx ngay trong RAM (không lưu đĩa/log khóa riêng). Desktop hỗ trợ Windows Certificate Store.",
      en: "Apply PKCS#7 detached digital signatures using .p12/.pfx certificates strictly in RAM (zero disk/log private key persistence).",
    },
    keywords: ["ky so", "digital sign", "pkcs7", "p12", "pfx", "chu ky so", "certificate"],
    inputs: { accept: ["application/pdf", "application/x-pkcs12"], min: 1, max: 2, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["acrobat", "pdf24", "ilovepdf"],
  },
  options: signDigitalOptionsSchema,
  defaultOptions: {
    p12Base64: "",
    password: "",
    signerName: "",
    reason: "Xác nhận tài liệu hợp lệ",
    location: "Việt Nam",
    pageNumber: 1,
  },
});
