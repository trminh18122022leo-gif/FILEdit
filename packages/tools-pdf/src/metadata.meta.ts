import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const metadataOptionsSchema = z.object({
  mode: z
    .enum(["edit", "strip-all"])
    .default("edit")
    .describe("Chế độ (edit: cập nhật | strip-all: xóa sạch mọi siêu dữ liệu & XMP)"),
  title: z.string().default("").describe("Tiêu đề (Title)"),
  author: z.string().default("").describe("Tác giả (Author)"),
  subject: z.string().default("").describe("Chủ đề (Subject)"),
  keywords: z.string().default("").describe("Từ khóa (Keywords, cách nhau bởi dấu phẩy)"),
  creator: z.string().default("").describe("Ứng dụng tạo (Creator)"),
  producer: z.string().default("").describe("Trình xuất (Producer)"),
});
export type MetadataOptions = z.infer<typeof metadataOptionsSchema>;

export const metadataToolDescriptor = defineToolDescriptor<MetadataOptions>({
  manifest: {
    id: "pdf.metadata",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Siêu dữ liệu PDF (Metadata)", en: "PDF Metadata" },
    description: {
      vi: "Xem, chỉnh sửa hoặc xóa sạch hoàn toàn siêu dữ liệu Info và XMP để bảo vệ quyền riêng tư.",
      en: "Inspect, edit, or completely strip Info and XMP metadata for privacy.",
    },
    keywords: ["metadata", "sieu du lieu", "xoa metadata", "tac gia", "xmp", "strip metadata"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 120 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 48 },
    parity: ["pdf24", "acrobat", "pdfx"],
  },
  options: metadataOptionsSchema,
  defaultOptions: { mode: "edit", title: "", author: "", subject: "", keywords: "", creator: "", producer: "" },
});
