import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const passwordGenOptionsSchema = z.object({
  mode: z
    .enum(["random", "passphrase"])
    .default("random")
    .describe("Kiểu mật khẩu (random: ngẫu nhiên mạnh | passphrase: cụm từ dễ nhớ)"),
  length: z.number().int().min(8).max(128).default(20).describe("Độ dài mật khẩu (random) hoặc số từ (4–12 khi passphrase)"),
  count: z.number().int().min(1).max(20).default(5).describe("Số lượng mật khẩu tạo ra"),
  includeUpper: z.boolean().default(true).describe("Bao gồm chữ HOA (A–Z)"),
  includeLower: z.boolean().default(true).describe("Bao gồm chữ thường (a–z)"),
  includeDigits: z.boolean().default(true).describe("Bao gồm chữ số (0–9)"),
  includeSymbols: z.boolean().default(true).describe("Bao gồm ký tự đặc biệt (!@#$%...)"),
  excludeAmbiguous: z.boolean().default(false).describe("Loại bỏ ký tự dễ nhầm (O/0, I/l/1)"),
});
export type PasswordGenOptions = z.infer<typeof passwordGenOptionsSchema>;

export const passwordGenToolDescriptor = defineToolDescriptor<PasswordGenOptions>({
  manifest: {
    id: "security.password-gen",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "security",
    name: { vi: "Tạo mật khẩu mạnh (WebCrypto)", en: "Offline Password Generator" },
    description: {
      vi: "Sinh mật khẩu ngẫu nhiên chuẩn mật mã ngoại tuyến bằng WebCrypto getRandomValues (không gửi mạng).",
      en: "Generate cryptographically strong offline passwords using WebCrypto getRandomValues.",
    },
    keywords: ["password generator", "tao mat khau manh", "webcrypto", "passphrase", "offline password"],
    inputs: { accept: [], min: 0, max: 0 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 16 },
    parity: ["pdf24"],
  },
  options: passwordGenOptionsSchema,
  defaultOptions: {
    mode: "random",
    length: 20,
    count: 5,
    includeUpper: true,
    includeLower: true,
    includeDigits: true,
    includeSymbols: true,
    excludeAmbiguous: false,
  },
});
