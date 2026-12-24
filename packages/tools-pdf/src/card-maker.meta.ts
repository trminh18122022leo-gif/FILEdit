import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const cardMakerOptionsSchema = z.object({
  template: z
    .enum(["greeting", "voucher", "invitation"])
    .default("voucher")
    .describe("Mẫu thiết kế (greeting: thiệp | voucher: phiếu ưu đãi | invitation: thiệp mời)"),
  curvedText: z
    .string()
    .default("CHÚC MỪNG ĐẶC BIỆT")
    .describe("Dòng chữ uốn cong phía trên"),
  headline: z.string().default("Kính tặng {{name}}").describe("Tiêu đề (hỗ trợ trộn CSV: {{name}}, {{code}})"),
  bodyText: z
    .string()
    .default("Mã ưu đãi: {{code}} — {{role}}\nÁp dụng toàn hệ thống FILEdit.")
    .describe("Nội dung chính (hỗ trợ {{column}}) [multiline]"),
  csvText: z
    .string()
    .default("name,code,role\nNguyễn Văn An,VIP01,Khách hàng VIP")
    .describe("Dữ liệu trộn mail-merge CSV (tùy chọn, hoặc tải file .csv lên) [multiline]"),
  accentColor: z.string().default("#D97757").describe("Màu nhấn"),
  bleedMm: z.number().min(0).max(10).default(3).describe("Vùng tràn lề in (bleed mm)"),
  drawCutMarks: z.boolean().default(true).describe("Vẽ vạch cắt bế (cut marks)"),
});
export type CardMakerOptions = z.infer<typeof cardMakerOptionsSchema>;

export const cardMakerToolDescriptor = defineToolDescriptor<CardMakerOptions>({
  manifest: {
    id: "pdf.card-maker",
    version: "0.5.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Thiết kế Thiệp / Voucher (Mail-Merge)", en: "Card & Voucher Maker" },
    description: {
      vi: "Tạo thiệp chúc mừng, voucher có chữ uốn cong, bleed & cut marks và trộn danh sách người nhận từ CSV.",
      en: "Create cards and vouchers with curved arc text, bleed & cut marks, and CSV mail-merge.",
    },
    keywords: ["card maker", "thiet ke thiep", "voucher", "mail merge csv", "chu uon cong", "bleed cut marks"],
    inputs: { accept: ["text/csv", "text/plain"], min: 0, max: 1 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 64 },
    parity: ["pdf24"],
  },
  options: cardMakerOptionsSchema,
  defaultOptions: {
    template: "voucher",
    curvedText: "CHÚC MỪNG ĐẶC BIỆT",
    headline: "Kính tặng {{name}}",
    bodyText: "Mã ưu đãi: {{code}} — {{role}}\nÁp dụng toàn hệ thống FILEdit.",
    csvText: "name,code,role\nNguyễn Văn An,VIP01,Khách hàng VIP",
    accentColor: "#D97757",
    bleedMm: 3,
    drawCutMarks: true,
  },
});
