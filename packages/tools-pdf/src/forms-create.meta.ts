import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const formsCreateOptionsSchema = z.object({
  fieldsJson: z
    .string()
    .default("")
    .describe("JSON danh sách trường biểu mẫu (trống = mẫu hóa đơn tự tính tổng) [multiline]"),
  title: z.string().default("Biểu mẫu FILEdit").describe("Tiêu đề trang biểu mẫu nếu tạo mới"),
});

export type FormsCreateOptions = z.infer<typeof formsCreateOptionsSchema>;

export const formsCreateToolDescriptor = defineToolDescriptor<FormsCreateOptions>({
  manifest: {
    id: "forms.create",
    version: "0.6.0",
    status: "beta",
    tier: "pro",
    category: "edit",
    name: { vi: "Tạo biểu mẫu & Auto-Calculate", en: "Form Designer & Auto-Calculate" },
    description: {
      vi: "Tạo trường text, checkbox, radio, dropdown, button, chữ ký, Barcode, định dạng/validation sẵn (ngày/tiền tệ/%/SĐT/email) và công thức tự tính tổng/tích.",
      en: "Create AcroForm text, checkbox, radio, dropdown, button, signature, barcode fields with formats, validation, and auto-calculate formulas.",
    },
    keywords: ["tao form", "forms create", "form designer", "barcode", "auto calculate", "acroform"],
    inputs: { accept: ["application/pdf"], min: 0, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["acrobat", "pdf24"],
  },
  options: formsCreateOptionsSchema,
  defaultOptions: { fieldsJson: "", title: "Biểu mẫu FILEdit" },
});
