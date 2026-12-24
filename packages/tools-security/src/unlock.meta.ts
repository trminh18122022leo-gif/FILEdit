import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const unlockOptionsSchema = z.object({
  password: z.string().min(1, "Vui lòng nhập mật khẩu mở khóa").default("").describe("Mật khẩu mở tệp PDF"),
});
export type UnlockOptions = z.infer<typeof unlockOptionsSchema>;

export const unlockToolDescriptor = defineToolDescriptor<UnlockOptions>({
  manifest: {
    id: "security.unlock",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "security",
    name: { vi: "Mở khóa PDF", en: "Unlock PDF" },
    description: {
      vi: "Gỡ mật khẩu bảo vệ tệp PDF khi bạn cung cấp đúng mật khẩu — xử lý 100% cục bộ bằng qpdf-wasm.",
      en: "Remove PDF password protection locally using qpdf-wasm when given the valid password.",
    },
    keywords: ["unlock pdf", "mo khoa pdf", "go mat khau", "decrypt pdf", "aes-256"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx"],
  },
  options: unlockOptionsSchema,
  defaultOptions: { password: "" },
});
