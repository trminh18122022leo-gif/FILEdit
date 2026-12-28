import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const editTextReplaceOptionsSchema = z.object({
  findText: z.string().min(1).describe("Đoạn chữ cần thay thế"),
  replaceText: z.string().default("").describe("Nội dung chữ mới"),
  caseSensitive: z.boolean().default(false).describe("Phân biệt chữ HOA / thường"),
  pageRange: z.string().default("all").describe("Trang áp dụng (ví dụ: all hoặc 1-2)"),
  fontFamily: z
    .enum(["be-vietnam-pro", "noto-sans"])
    .default("be-vietnam-pro")
    .describe("Font tiếng Việt thay thế"),
  textColor: z.string().default("#1C1917").describe("Màu chữ mới"),
  fitWidth: z.boolean().default(true).describe("Tự co cỡ chữ nếu đoạn mới dài hơn hộp cũ"),
});

export type EditTextReplaceOptions = z.infer<typeof editTextReplaceOptionsSchema>;

export const editTextReplaceToolDescriptor = defineToolDescriptor<EditTextReplaceOptions>({
  manifest: {
    id: "edit.text-replace",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: {
      vi: "Sửa chữ gốc mức 1 (Theo tọa độ)",
      en: "Level 1 Text Replace (In-place)",
    },
    description: {
      vi: "Che nền cũ theo màu lấy mẫu xung quanh và thay chữ tại chỗ khớp tọa độ/cỡ chữ. Lưu ý: chế độ tự dồn dòng đoạn văn (Reflow) nằm ở bản nâng cao.",
      en: "Samples surrounding background color to mask and replace text in-place by coordinates. Note: automatic paragraph reflow is available in the advanced edition.",
    },
    keywords: [
      "sua chu",
      "thay the chu",
      "replace text",
      "edit text",
      "text replace",
      "doi chu pdf",
      "chinh sua van ban",
    ],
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
      estimatedMemoryMB: 128,
    },
    parity: ["acrobat", "pdf24", "pdfx"],
  },
  options: editTextReplaceOptionsSchema,
  defaultOptions: {
    findText: "",
    replaceText: "",
    caseSensitive: false,
    pageRange: "all",
    fontFamily: "be-vietnam-pro",
    textColor: "#1C1917",
    fitWidth: true,
  },
});
