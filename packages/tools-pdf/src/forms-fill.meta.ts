import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const formsFillOptionsSchema = z.object({
  fieldsJson: z
    .string()
    .default("{}")
    .describe("JSON giá trị điền biểu mẫu (key: tên trường) [multiline]"),
  markStyle: z
    .enum(["check", "cross", "circle", "square"])
    .default("check")
    .describe("Kiểu dấu tích checkbox/radio (Mark Style)"),
  flatten: z.boolean().default(false).describe("Làm phẳng biểu mẫu sau khi điền"),
});

export type FormsFillOptions = z.infer<typeof formsFillOptionsSchema>;

export const formsFillToolDescriptor = defineToolDescriptor<FormsFillOptions>({
  manifest: {
    id: "forms.fill",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: { vi: "Điền biểu mẫu PDF (AcroForm)", en: "Fill PDF Forms (AcroForm)" },
    description: {
      vi: "Điền text, checkbox, radio, dropdown hỗ trợ tiếng Việt, chọn kiểu dấu tích Check/Cross/Circle/Square và tùy chọn flatten.",
      en: "Fill AcroForm text, checkbox, radio, dropdown fields with Vietnamese fonts, Mark Styles, and optional flatten.",
    },
    keywords: ["form", "dien bieu mau", "acroform", "fill", "checkbox", "radio", "mark style"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["acrobat", "pdf24", "pdfx", "readdle"],
  },
  options: formsFillOptionsSchema,
  defaultOptions: { fieldsJson: "{}", markStyle: "check", flatten: false },
});
