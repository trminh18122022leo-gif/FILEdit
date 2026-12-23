import { z } from "zod";
import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";

export const mergeOptionsSchema = z.object({});
export type MergeOptions = z.infer<typeof mergeOptionsSchema>;

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException("Tác vụ ghép PDF đã bị hủy.", "AbortError");
  }
}

export const mergePdfPlugin = defineTool<MergeOptions>({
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
  options: mergeOptionsSchema,
  defaultOptions: {},
  async run(ctx, input) {
    checkAborted(ctx.signal);

    if (input.length < 2) {
      throw new Error("Cần ít nhất 2 tệp PDF để thực hiện ghép.");
    }

    ctx.progress({ percent: 5, message: "Đang khởi tạo tài liệu đích..." });
    const merged = await PDFDocument.create();

    for (let i = 0; i < input.length; i++) {
      checkAborted(ctx.signal);
      const ref = input[i]!;
      const bytes = await ctx.files.getBytes(ref);

      const validation = validateFileInput(bytes, ["application/pdf"], ref.mime);
      if (!validation.ok) {
        throw new Error(`Tệp thứ ${i + 1} không hợp lệ: ${validation.error}`);
      }

      let src: PDFDocument;
      try {
        src = await PDFDocument.load(bytes, { ignoreEncryption: false });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/encrypt/i.test(msg)) {
          throw new Error(
            `Tệp thứ ${i + 1} đang được mã hóa. Vui lòng mở khóa trước khi ghép.`
          );
        }
        throw new Error(
          `Không thể đọc tệp thứ ${i + 1} (tệp có thể bị hỏng bảng xref hoặc cắt cụt).`
        );
      }

      const indices = src.getPageIndices();
      const copied = await merged.copyPages(src, indices);
      for (const page of copied) {
        merged.addPage(page);
      }

      const percent = Math.round(10 + ((i + 1) / input.length) * 78);
      ctx.progress({
        percent,
        message: `Đã ghép ${i + 1}/${input.length} tệp...`,
      });
    }

    checkAborted(ctx.signal);
    ctx.progress({ percent: 92, message: "Đang đóng gói PDF đầu ra..." });
    const outBytes = await merged.save();
    const outRef = await ctx.files.put("merged.pdf", "application/pdf", outBytes);

    ctx.progress({ percent: 100, message: "Hoàn tất ghép PDF" });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã ghép ${input.length} tệp thành ${merged.getPageCount()} trang.`,
        en: `Merged ${input.length} files into ${merged.getPageCount()} pages.`,
      },
      metadata: {
        pageCount: merged.getPageCount(),
        fileCount: input.length,
      },
    };
  },
});
