import { z } from "zod";
import type { ToolManifest } from "@filedit/plugin-sdk";

export interface CatalogToolEntry {
  manifest: ToolManifest;
  optionsSchema: z.ZodTypeAny;
  defaultOptions: Record<string, unknown>;
}

/**
 * Lightweight manifest + Zod schema catalog for the homepage UI.
 * Engine implementations (`pdf-lib`, `qpdf-wasm`) load ONLY inside the lazy Web Worker
 * so initial homepage JS stays far below the 250 KB gzip budget (KPI K6).
 */
export const CATALOG_TOOLS: CatalogToolEntry[] = [
  {
    manifest: {
      id: "pdf.merge",
      version: "0.1.0",
      status: "beta",
      tier: "free",
      category: "organize",
      name: { vi: "Ghép PDF", en: "Merge PDF" },
      description: {
        vi: "Ghép nhiều tệp PDF theo đúng thứ tự kéo-thả ngay trên máy, giữ nguyên dấu tiếng Việt.",
        en: "Combine multiple PDF files in drag-and-drop order locally while preserving fonts.",
      },
      keywords: ["ghep pdf", "noi file", "merge", "combine pdf", "sap xep"],
      inputs: {
        accept: ["application/pdf"],
        min: 2,
        max: 50,
        maxFreeBatch: 5,
        maxBytesClient: 100 * 1024 * 1024,
      },
      runtime: "client",
      capabilities: {
        offline: true,
        sendsDataOffDevice: false,
        estimatedMemoryMB: 64,
      },
      parity: ["ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"],
    },
    optionsSchema: z.object({}),
    defaultOptions: {},
  },
  {
    manifest: {
      id: "pdf.rotate",
      version: "0.1.0",
      status: "beta",
      tier: "free",
      category: "organize",
      name: { vi: "Xoay trang PDF", en: "Rotate PDF" },
      description: {
        vi: "Xoay tất cả hoặc các trang được chọn 90°, 180°, 270° ngay trên thiết bị.",
        en: "Rotate all or selected PDF pages by 90°, 180°, or 270° locally.",
      },
      keywords: ["xoay pdf", "xoay trang", "rotate", "90", "180", "270"],
      inputs: {
        accept: ["application/pdf"],
        min: 1,
        max: 1,
        maxBytesClient: 150 * 1024 * 1024,
      },
      runtime: "client",
      capabilities: {
        offline: true,
        sendsDataOffDevice: false,
        estimatedMemoryMB: 48,
      },
      parity: ["ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"],
    },
    optionsSchema: z.object({
      angle: z
        .enum(["90", "180", "270"])
        .default("90")
        .describe("Góc xoay theo chiều kim đồng hồ (°)"),
      pages: z
        .string()
        .trim()
        .default("all")
        .describe('Trang cần xoay: "all", "1,3", hoặc "1-2"'),
    }),
    defaultOptions: { angle: "90", pages: "all" },
  },
  {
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
    optionsSchema: z.object({
      userPassword: z.string().min(1).describe("Mật khẩu mở tệp (Open Password)"),
      ownerPassword: z.string().default("").describe("Mật khẩu chủ sở hữu (tùy chọn)"),
      allowPrint: z.enum(["full", "low", "none"]).default("full").describe("Quyền in ấn"),
      allowModify: z
        .enum(["all", "annotate", "form", "assembly", "none"])
        .default("none")
        .describe("Quyền chỉnh sửa"),
      allowExtract: z.boolean().default(false).describe("Cho phép sao chép / trích xuất"),
      allowAccessibility: z.boolean().default(true).describe("Cho phép trình đọc màn hình"),
      allowAnnotate: z.boolean().default(false).describe("Cho phép thêm chú thích"),
      allowFillForms: z.boolean().default(true).describe("Cho phép điền biểu mẫu"),
      allowAssemble: z.boolean().default(false).describe("Cho phép ghép / xoay / xóa trang"),
    }),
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
  },
];
