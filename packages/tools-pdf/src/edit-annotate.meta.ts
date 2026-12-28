import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const editAnnotateOptionsSchema = z.object({
  annotationType: z
    .enum(["highlight", "text-note", "ink", "stamp", "underline", "strikeout"])
    .default("highlight")
    .describe("Loại chú thích chuẩn PDF"),
  pageNumber: z
    .number()
    .int()
    .min(1)
    .default(1)
    .describe("Trang gắn chú thích"),
  targetText: z
    .string()
    .default("")
    .describe("Từ khóa tự dò vị trí (Highlight/Underline/StrikeOut)"),
  contents: z
    .string()
    .default("Ghi chú kiểm duyệt")
    .describe("Nội dung ghi chú / chú thích"),
  author: z
    .string()
    .default("FILEdit")
    .describe("Tên tác giả chú thích"),
  stampName: z
    .enum(["Approved", "Draft", "Confidential", "Reviewed", "Custom"])
    .default("Approved")
    .describe("Mẫu con dấu (/Name)"),
  stampLabel: z
    .string()
    .default("Đã duyệt")
    .describe("Nhãn tiếng Việt hiển thị trên con dấu"),
  color: z
    .string()
    .default("#F59E0B")
    .describe("Màu chú thích"),
  opacity: z
    .number()
    .min(0.1)
    .max(1)
    .default(0.45)
    .describe("Độ mờ (0.1–1.0)"),
  x: z.number().min(0).default(50).describe("Tọa độ X (pt, tính từ trái)"),
  y: z.number().min(0).default(100).describe("Tọa độ Y (pt, tính từ trên)"),
  width: z.number().min(10).default(180).describe("Chiều rộng (pt)"),
  height: z.number().min(10).default(24).describe("Chiều cao (pt)"),
  annotationsJson: z
    .string()
    .default("")
    .describe("JSON danh sách nhiều chú thích cùng lúc (tùy chọn) [multiline]"),
});

export type EditAnnotateOptions = z.infer<typeof editAnnotateOptionsSchema>;

export const editAnnotateToolDescriptor = defineToolDescriptor<EditAnnotateOptions>({
  manifest: {
    id: "edit.annotate",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: {
      vi: "Chú thích chuẩn PDF (Acrobat)",
      en: "Standard PDF Annotations",
    },
    description: {
      vi: "Gắn Highlight, Ghi chú dán, Ink vẽ tay và Con dấu chuẩn PDF Annotation thật — đọc & sửa được trong Adobe Acrobat, Chrome và Preview.",
      en: "Add true ISO 32000-1 PDF Annotations (Highlight, Text Note, Ink, Stamp) editable in Adobe Acrobat, Chrome, and Preview.",
    },
    keywords: [
      "annotate",
      "chu thich",
      "highlight",
      "to sang",
      "sticky note",
      "ghi chu",
      "ink",
      "stamp",
      "con dau",
      "acrobat",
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
      estimatedMemoryMB: 96,
    },
    parity: ["acrobat", "pdf24", "pdfx", "readdle"],
  },
  options: editAnnotateOptionsSchema,
  defaultOptions: {
    annotationType: "highlight",
    pageNumber: 1,
    targetText: "",
    contents: "Ghi chú kiểm duyệt",
    author: "FILEdit",
    stampName: "Approved",
    stampLabel: "Đã duyệt",
    color: "#F59E0B",
    opacity: 0.45,
    x: 50,
    y: 100,
    width: 180,
    height: 24,
    annotationsJson: "",
  },
});
