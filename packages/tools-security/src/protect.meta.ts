import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const protectOptionsSchema = z.object({
  userPassword: z
    .string()
    .min(1, "Mật khẩu mở tệp phải có ít nhất 1 ký tự")
    .describe("Mật khẩu mở tệp (Open Password)"),
  ownerPassword: z
    .string()
    .default("")
    .describe("Mật khẩu chủ sở hữu (Owner Password — tùy chọn)"),
  allowPrint: z
    .enum(["full", "low", "none"])
    .default("full")
    .describe("Quyền in ấn (full / low / none)"),
  allowModify: z
    .enum(["all", "annotate", "form", "assembly", "none"])
    .default("none")
    .describe("Quyền chỉnh sửa nội dung"),
  allowExtract: z.boolean().default(false).describe("Cho phép sao chép / trích xuất nội dung"),
  allowAccessibility: z.boolean().default(true).describe("Cho phép trình đọc màn hình truy cập"),
  allowAnnotate: z.boolean().default(false).describe("Cho phép thêm chú thích"),
  allowFillForms: z.boolean().default(true).describe("Cho phép điền biểu mẫu"),
  allowAssemble: z.boolean().default(false).describe("Cho phép ghép / xoay / xóa trang"),
});

export type ProtectOptions = z.infer<typeof protectOptionsSchema>;

export const protectToolDescriptor = defineToolDescriptor<ProtectOptions>({
  manifest: {
    id: "security.protect",
    version: "0.1.0",
    status: "beta",
    tier: "free",
    category: "security",
    name: { vi: "Khóa PDF AES-256", en: "Protect PDF (AES-256)" },
    description: {
      vi: "Mã hóa mật khẩu mở/chủ sở hữu và thiết lập đầy đủ 7 quyền hạn chế bằng qpdf-wasm cục bộ.",
      en: "Encrypt PDFs with AES-256 open/owner passwords and 7 granular permissions locally.",
    },
    keywords: ["khoa pdf", "mat khau", "aes-256", "ma hoa", "protect", "encrypt", "password"],
    inputs: {
      accept: ["application/pdf"],
      min: 1,
      max: 1,
      maxBytesClient: 100 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: {
      offline: true,
      sendsDataOffDevice: false,
      estimatedMemoryMB: 96,
    },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx"],
  },
  options: protectOptionsSchema,
  defaultOptions: {
    userPassword: "",
    ownerPassword: "",
    allowPrint: "full",
    allowModify: "none",
    allowExtract: false,
    allowAccessibility: true,
    allowAnnotate: false,
    allowFillForms: true,
    allowAssemble: false,
  },
});
