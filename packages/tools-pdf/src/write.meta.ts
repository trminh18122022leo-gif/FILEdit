import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const writeOptionsSchema = z.object({
  template: z
    .enum(["blank", "letter", "quote", "cv"])
    .default("letter")
    .describe("Mẫu tài liệu (blank: trống | letter: thư | quote: báo giá | cv: hồ sơ cá nhân)"),
  title: z.string().default("BÁO GIÁ / THƯ MẪU").describe("Tiêu đề chính"),
  subtitle: z.string().default("Ngày 23/12/2026 — TP. Hồ Chí Minh").describe("Phụ đề / Ngày tháng"),
  author: z.string().default("Nguyễn Văn An").describe("Người gửi / Ứng viên"),
  body: z
    .string()
    .default(
      "Kính gửi Quý đối tác,\n\nĐây là tài liệu soạn trực tiếp bằng FILEdit Local-First.\nHỗ trợ trọn vẹn dấu tiếng Việt: ặ ữ ỳ ẵ Đ đ.\n\nTrân trọng,\nNguyễn Văn An"
    )
    .describe("Nội dung văn bản [multiline]"),
  pageSize: z.enum(["A4", "Letter"]).default("A4").describe("Khổ giấy"),
  fontSize: z.number().min(9).max(20).default(11).describe("Cỡ chữ nội dung (pt)"),
});
export type WriteOptions = z.infer<typeof writeOptionsSchema>;

export const writeToolDescriptor = defineToolDescriptor<WriteOptions>({
  manifest: {
    id: "pdf.write",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Soạn thảo nhanh → PDF", en: "Write PDF" },
    description: {
      vi: "Soạn thư, báo giá hoặc CV nhanh và xuất PDF chuẩn font tiếng Việt offline.",
      en: "Quickly draft letters, quotes, or CVs and export crisp Unicode PDFs offline.",
    },
    keywords: ["soan thao pdf", "write pdf", "tao thu", "bao gia", "cv nhanh", "viet pdf"],
    inputs: { accept: [], min: 0, max: 0 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 48 },
    parity: ["pdf24"],
  },
  options: writeOptionsSchema,
  defaultOptions: {
    template: "letter",
    title: "BÁO GIÁ / THƯ MẪU",
    subtitle: "Ngày 23/12/2026 — TP. Hồ Chí Minh",
    author: "Nguyễn Văn An",
    body: "Kính gửi Quý đối tác,\n\nĐây là tài liệu soạn trực tiếp bằng FILEdit Local-First.\nHỗ trợ trọn vẹn dấu tiếng Việt: ặ ữ ỳ ẵ Đ đ.\n\nTrân trọng,\nNguyễn Văn An",
    pageSize: "A4",
    fontSize: 11,
  },
});
