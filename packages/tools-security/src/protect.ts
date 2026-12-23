import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";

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

interface QpdfRuntime {
  callMain: (args: string[]) => number;
  FS: {
    writeFile: (path: string, data: Uint8Array) => void;
    readFile: (path: string) => Uint8Array;
    unlink: (path: string) => void;
  };
}

let cachedFactory:
  | ((opts?: {
      locateFile?: (file: string) => string;
      print?: (s: string) => void;
      printErr?: (s: string) => void;
      noInitialRun?: boolean;
    }) => Promise<QpdfRuntime>)
  | null = null;

async function resolveQpdfWasmUrl(): Promise<string> {
  // Browser / Web Worker: load precached local WASM file (100% offline — Rule 3)
  if (typeof window !== "undefined" || typeof self !== "undefined") {
    const g = globalThis as unknown as { location?: { origin?: string } };
    if (g.location?.origin && /^https?:/.test(g.location.origin)) {
      return `${g.location.origin}/wasm/qpdf.wasm`;
    }
  }
  // Node / Vitest: resolve package asset on disk (hidden from browser bundler)
  const nodeModuleSpec = "node:module";
  const nodeMod = (await import(/* @vite-ignore */ nodeModuleSpec)) as {
    createRequire: (url: string) => { resolve: (id: string) => string };
  };
  const req = nodeMod.createRequire(import.meta.url);
  return req.resolve("@neslinesli93/qpdf-wasm/dist/qpdf.wasm");
}

async function createQpdfInstance(stderrBuf: string[]): Promise<QpdfRuntime> {
  if (!cachedFactory) {
    const mod = await import("@neslinesli93/qpdf-wasm");
    cachedFactory = mod.default as unknown as NonNullable<typeof cachedFactory>;
  }
  const wasmLoc = await resolveQpdfWasmUrl();
  return cachedFactory({
    locateFile: () => wasmLoc,
    noInitialRun: true,
    print: () => {},
    printErr: (msg: string) => {
      stderrBuf.push(msg);
    },
  });
}

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException("Tác vụ mã hóa PDF đã bị hủy.", "AbortError");
  }
}

function deriveOwnerPassword(userPw: string, ownerPw: string): string {
  if (ownerPw.trim().length > 0) return ownerPw;
  // Deterministic non-identical owner password if user leaves Owner empty
  return `${userPw}#FILEditOwner`;
}

export const protectPdfPlugin = defineTool<ProtectOptions>({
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
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) {
      throw new Error("Vui lòng chọn 1 tệp PDF để khóa.");
    }

    const parsed = protectOptionsSchema.parse(options);
    ctx.progress({ percent: 10, message: "Đang kiểm tra tệp PDF..." });

    const bytes = await ctx.files.getBytes(ref);
    const validation = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!validation.ok) {
      throw new Error(`Tệp đầu vào không hợp lệ: ${validation.error}`);
    }

    checkAborted(ctx.signal);
    ctx.progress({ percent: 30, message: "Đang nạp engine qpdf-wasm (cục bộ)..." });

    const stderrBuf: string[] = [];
    const qpdf = await createQpdfInstance(stderrBuf);

    const inPath = "/in.pdf";
    const outPath = "/out.pdf";

    try {
      checkAborted(ctx.signal);
      qpdf.FS.writeFile(inPath, bytes);

      const ownerPw = deriveOwnerPassword(parsed.userPassword, parsed.ownerPassword);
      const effectiveModify =
        parsed.allowModify !== "none"
          ? parsed.allowModify
          : parsed.allowAnnotate
            ? "annotate"
            : parsed.allowFillForms
              ? "form"
              : parsed.allowAssemble
                ? "assembly"
                : "none";

      // Argument array only — zero shell interpolation (Rule 6)
      const args = [
        "--encrypt",
        parsed.userPassword,
        ownerPw,
        "256",
        `--print=${parsed.allowPrint}`,
        `--modify=${effectiveModify}`,
        `--extract=${parsed.allowExtract ? "y" : "n"}`,
        `--accessibility=${parsed.allowAccessibility ? "y" : "n"}`,
        `--annotate=${parsed.allowAnnotate ? "y" : "n"}`,
        `--form=${parsed.allowFillForms ? "y" : "n"}`,
        `--assemble=${parsed.allowAssemble ? "y" : "n"}`,
        "--",
        inPath,
        outPath,
      ];

      ctx.progress({ percent: 60, message: "Đang mã hóa AES-256..." });
      const exitCode = qpdf.callMain(args);
      if (exitCode !== 0 && exitCode !== 3) {
        const detail = stderrBuf.join(" ").trim();
        if (/password/i.test(detail)) {
          throw new Error("Tệp PDF đã có mật khẩu. Vui lòng mở khóa trước khi mã hóa lại.");
        }
        throw new Error(
          `Không thể mã hóa tệp PDF (mã qpdf ${exitCode}). Tệp có thể bị hỏng bảng xref.`
        );
      }

      checkAborted(ctx.signal);
      const encrypted = qpdf.FS.readFile(outPath);
      const copied = new Uint8Array(encrypted.byteLength);
      copied.set(encrypted);

      const baseName = ref.name.replace(/\.pdf$/i, "") || "document";
      const outRef = await ctx.files.put(
        `${baseName}-protected.pdf`,
        "application/pdf",
        copied
      );

      ctx.progress({ percent: 100, message: "Hoàn tất mã hóa AES-256" });
      return {
        outputs: [outRef],
        summary: {
          vi: "Đã mã hóa PDF bằng chuẩn AES-256 (R=6) với đầy đủ 7 quyền hạn chế.",
          en: "Encrypted PDF using AES-256 (R=6) with 7 granular permission flags.",
        },
        metadata: {
          algorithm: "AES-256",
          revision: 6,
          permissions: {
            print: parsed.allowPrint,
            modify: effectiveModify,
            extract: parsed.allowExtract,
            accessibility: parsed.allowAccessibility,
            annotate: parsed.allowAnnotate,
            fillForms: parsed.allowFillForms,
            assemble: parsed.allowAssemble,
          },
        },
      };
    } finally {
      // Immediately clear temporary files from Emscripten MEMFS
      try {
        qpdf.FS.unlink(inPath);
      } catch {
        // ignore if not written
      }
      try {
        qpdf.FS.unlink(outPath);
      } catch {
        // ignore if not written
      }
    }
  },
});
