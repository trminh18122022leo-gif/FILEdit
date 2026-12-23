import { z } from "zod";
import { degrees, PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";

export const rotateOptionsSchema = z.object({
  angle: z.enum(["90", "180", "270"]).default("90").describe("Góc xoay theo chiều kim đồng hồ (°)"),
  pages: z
    .string()
    .trim()
    .default("all")
    .describe('Trang cần xoay: "all", "1,3", hoặc "1-2"'),
});

export type RotateOptions = z.infer<typeof rotateOptionsSchema>;

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException("Tác vụ xoay trang PDF đã bị hủy.", "AbortError");
  }
}

function parsePageSelection(spec: string, totalPages: number): Set<number> {
  const cleaned = spec.trim().toLowerCase();
  if (!cleaned || cleaned === "all" || cleaned === "tat ca") {
    return new Set(Array.from({ length: totalPages }, (_, i) => i));
  }

  const selected = new Set<number>();
  for (const rawPart of cleaned.split(",")) {
    const part = rawPart.trim();
    if (!part) continue;
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1]!, 10);
      const end = Number.parseInt(rangeMatch[2]!, 10);
      if (start < 1 || end < start || end > totalPages) {
        throw new Error(
          `Khoảng trang không hợp lệ: "${part}" (tài liệu có ${totalPages} trang).`
        );
      }
      for (let p = start; p <= end; p++) selected.add(p - 1);
      continue;
    }
    const singleMatch = part.match(/^(\d+)$/);
    if (singleMatch) {
      const p = Number.parseInt(singleMatch[1]!, 10);
      if (p < 1 || p > totalPages) {
        throw new Error(`Số trang vượt giới hạn: ${p} (tài liệu có ${totalPages} trang).`);
      }
      selected.add(p - 1);
      continue;
    }
    throw new Error(`Cú pháp chọn trang không hợp lệ: "${part}".`);
  }

  if (selected.size === 0) {
    throw new Error("Không có trang nào được chọn để xoay.");
  }
  return selected;
}

export const rotatePdfPlugin = defineTool<RotateOptions>({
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
  options: rotateOptionsSchema,
  defaultOptions: {
    angle: "90",
    pages: "all",
  },
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) {
      throw new Error("Vui lòng chọn 1 tệp PDF.");
    }

    const parsed = rotateOptionsSchema.parse(options);
    const delta = Number.parseInt(parsed.angle, 10);

    ctx.progress({ percent: 15, message: "Đang kiểm tra tệp PDF..." });
    const bytes = await ctx.files.getBytes(ref);
    const validation = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!validation.ok) {
      throw new Error(`Tệp đầu vào không hợp lệ: ${validation.error}`);
    }

    let doc: PDFDocument;
    try {
      doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/encrypt/i.test(msg)) {
        throw new Error("Tệp PDF đang được mã hóa. Vui lòng mở khóa trước khi xoay.");
      }
      throw new Error("Không thể đọc tệp PDF (tệp có thể bị hỏng bảng xref hoặc cắt cụt).");
    }

    const pages = doc.getPages();
    const targetIndices = parsePageSelection(parsed.pages, pages.length);

    ctx.progress({ percent: 50, message: `Đang xoay ${targetIndices.size} trang...` });
    for (const idx of targetIndices) {
      checkAborted(ctx.signal);
      const page = pages[idx]!;
      const current = page.getRotation().angle;
      const next = (((current + delta) % 360) + 360) % 360;
      page.setRotation(degrees(next));
    }

    checkAborted(ctx.signal);
    ctx.progress({ percent: 88, message: "Đang lưu tệp PDF..." });
    const outBytes = await doc.save();
    const baseName = ref.name.replace(/\.pdf$/i, "") || "document";
    const outRef = await ctx.files.put(
      `${baseName}-rotated-${delta}.pdf`,
      "application/pdf",
      outBytes
    );

    ctx.progress({ percent: 100, message: "Hoàn tất xoay trang" });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã xoay ${targetIndices.size}/${pages.length} trang thêm ${delta}°.`,
        en: `Rotated ${targetIndices.size}/${pages.length} pages by ${delta}°.`,
      },
      metadata: {
        pageCount: pages.length,
        rotatedCount: targetIndices.size,
        angle: delta,
      },
    };
  },
});
