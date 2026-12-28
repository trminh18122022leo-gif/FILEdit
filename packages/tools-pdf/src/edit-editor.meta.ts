import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const editEditorOptionsSchema = z.object({
  editorSpecJson: z
    .string()
    .default("[]")
    .describe("JSON danh sách đối tượng chỉnh sửa [multiline]"),
  fontFamily: z
    .enum(["be-vietnam-pro", "noto-sans"])
    .default("be-vietnam-pro")
    .describe("Font chữ tiếng Việt nhúng subset"),
  quickText: z
    .string()
    .default("")
    .describe("Văn bản chèn nhanh (tùy chọn khi không dùng canvas)"),
  quickPage: z
    .number()
    .int()
    .min(1)
    .default(1)
    .describe("Trang chèn nhanh"),
});

export type EditEditorOptions = z.infer<typeof editEditorOptionsSchema>;

export const editEditorToolDescriptor = defineToolDescriptor<EditEditorOptions>({
  manifest: {
    id: "edit.editor",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "edit",
    name: {
      vi: "Trình soạn PDF trực quan",
      en: "Visual PDF Editor",
    },
    description: {
      vi: "Canvas 60fps thêm chữ tiếng Việt, ảnh, hình khối xoay tự do, vẽ tay, ghi chú, con dấu, Undo/Redo ≥ 50 bước và tự lưu nháp.",
      en: "60fps canvas editor for Vietnamese text, images, freely rotatable shapes, freehand, notes, stamps, 50+ undo/redo steps, and autosave.",
    },
    keywords: [
      "editor",
      "soan pdf",
      "chinh sua pdf",
      "canvas",
      "ve tay",
      "con dau",
      "stamp",
      "xoay hinh",
      "them chu",
      "edit pdf",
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
    parity: ["acrobat", "pdf24", "pdfx", "readdle", "ilovepdf"],
  },
  options: editEditorOptionsSchema,
  defaultOptions: {
    editorSpecJson: "[]",
    fontFamily: "be-vietnam-pro",
    quickText: "",
    quickPage: 1,
  },
});
