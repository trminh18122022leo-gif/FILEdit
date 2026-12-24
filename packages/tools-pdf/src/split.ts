import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool, type FileRef } from "@filedit/plugin-sdk";
import { splitOptionsSchema, splitToolDescriptor, type SplitOptions } from "./split.meta";
import {
  analyzePagePixels,
  checkAborted,
  getPdfOutlines,
  parseSplitGroups,
  renderPdfPages,
  sanitizeBaseName,
} from "./shared";

export { splitOptionsSchema, type SplitOptions } from "./split.meta";

export const splitPdfPlugin = defineTool<SplitOptions>({
  ...splitToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF để tách.");
    const opts = splitOptionsSchema.parse(options);

    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    let src: PDFDocument;
    try {
      src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(
        /encrypt/i.test(msg)
          ? "Tệp PDF đang được mã hóa. Vui lòng mở khóa trước khi tách."
          : "Không thể đọc tệp PDF (tệp có thể bị hỏng bảng xref)."
      );
    }

    const totalPages = src.getPageCount();
    const baseName = sanitizeBaseName(ref.name);
    const warnings: string[] = [];
    const outputs: FileRef[] = [];

    const emitChunk = async (pageIndices: number[], partIdx: number): Promise<FileRef> => {
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(src, pageIndices);
      for (const p of copied) outDoc.addPage(p);
      const outBytes = await outDoc.save();
      return ctx.files.put(`${baseName}-part${partIdx}.pdf`, "application/pdf", outBytes);
    };

    if (opts.mode === "range") {
      const groups = parseSplitGroups(opts.ranges, totalPages);
      for (let i = 0; i < groups.length; i++) {
        checkAborted(ctx.signal);
        outputs.push(await emitChunk(groups[i]!, i + 1));
        ctx.progress({ percent: Math.round(((i + 1) / groups.length) * 95) });
      }
    } else if (opts.mode === "bookmark") {
      ctx.progress({ percent: 15, message: "Đang đọc cây dấu trang (bookmark)..." });
      const outlines = await getPdfOutlines(bytes);
      const topLevel = outlines
        .filter((o) => o.level === 1)
        .map((o) => o.pageNumber)
        .sort((a, b) => a - b);
      const starts = Array.from(new Set(topLevel)).filter((p) => p >= 1 && p <= totalPages);

      if (starts.length === 0) {
        throw new Error("Tệp PDF không có dấu trang (bookmark) cấp 1 để tách.");
      }

      const groups: number[][] = [];
      if (starts[0]! > 1) {
        groups.push(Array.from({ length: starts[0]! - 1 }, (_, i) => i));
      }
      for (let i = 0; i < starts.length; i++) {
        const s = starts[i]!;
        const e = i + 1 < starts.length ? starts[i + 1]! - 1 : totalPages;
        if (e >= s) {
          groups.push(Array.from({ length: e - s + 1 }, (_, k) => s - 1 + k));
        }
      }
      for (let i = 0; i < groups.length; i++) {
        checkAborted(ctx.signal);
        outputs.push(await emitChunk(groups[i]!, i + 1));
        ctx.progress({ percent: Math.round(25 + ((i + 1) / groups.length) * 70) });
      }
    } else if (opts.mode === "blank") {
      ctx.progress({ percent: 10, message: "Đang quét tìm trang trắng phân cách..." });
      const rendered = await renderPdfPages(bytes, 72);
      const blankSet = new Set<number>();
      for (const rp of rendered) {
        checkAborted(ctx.signal);
        const analysis = analyzePagePixels(rp.image, 245);
        if (analysis.whiteRatio >= opts.blankThreshold) {
          blankSet.add(rp.pageNumber - 1);
        }
      }

      const groups: number[][] = [];
      let current: number[] = [];
      for (let i = 0; i < totalPages; i++) {
        if (blankSet.has(i)) {
          if (current.length > 0) {
            groups.push(current);
            current = [];
          }
        } else {
          current.push(i);
        }
      }
      if (current.length > 0) groups.push(current);

      if (groups.length === 0) {
        throw new Error("Tất cả các trang đều bị phát hiện là trang trắng.");
      }

      for (let i = 0; i < groups.length; i++) {
        checkAborted(ctx.signal);
        outputs.push(await emitChunk(groups[i]!, i + 1));
        ctx.progress({ percent: Math.round(50 + ((i + 1) / groups.length) * 45) });
      }
    } else {
      // mode === "size"
      const maxBytes = Math.round(opts.maxSizeMB * 1024 * 1024);
      ctx.progress({ percent: 10, message: `Đang chia theo giới hạn ${opts.maxSizeMB} MB...` });

      let chunkPages: number[] = [];
      let lastValidBytes: Uint8Array | null = null;
      let partIdx = 1;

      const serializeChunk = async (indices: number[]): Promise<Uint8Array> => {
        const d = await PDFDocument.create();
        const copied = await d.copyPages(src, indices);
        for (const p of copied) d.addPage(p);
        return d.save();
      };

      for (let i = 0; i < totalPages; i++) {
        checkAborted(ctx.signal);
        const candidate = [...chunkPages, i];
        const candidateBytes = await serializeChunk(candidate);

        if (candidateBytes.byteLength <= maxBytes) {
          chunkPages = candidate;
          lastValidBytes = candidateBytes;
        } else if (chunkPages.length === 0) {
          // Single page alone exceeds target size — emit it with warning
          warnings.push(
            `Trang ${i + 1} có dung lượng ${(candidateBytes.byteLength / (1024 * 1024)).toFixed(2)} MB vượt giới hạn ${opts.maxSizeMB} MB nên được xuất riêng.`
          );
          outputs.push(
            await ctx.files.put(`${baseName}-part${partIdx++}.pdf`, "application/pdf", candidateBytes)
          );
        } else {
          outputs.push(
            await ctx.files.put(
              `${baseName}-part${partIdx++}.pdf`,
              "application/pdf",
              lastValidBytes!
            )
          );
          const singleBytes = await serializeChunk([i]);
          if (singleBytes.byteLength > maxBytes) {
            warnings.push(
              `Trang ${i + 1} có dung lượng ${(singleBytes.byteLength / (1024 * 1024)).toFixed(2)} MB vượt giới hạn ${opts.maxSizeMB} MB nên được xuất riêng.`
            );
            outputs.push(
              await ctx.files.put(`${baseName}-part${partIdx++}.pdf`, "application/pdf", singleBytes)
            );
            chunkPages = [];
            lastValidBytes = null;
          } else {
            chunkPages = [i];
            lastValidBytes = singleBytes;
          }
        }
        ctx.progress({ percent: Math.round(10 + ((i + 1) / totalPages) * 85) });
      }

      if (chunkPages.length > 0 && lastValidBytes) {
        outputs.push(
          await ctx.files.put(`${baseName}-part${partIdx}.pdf`, "application/pdf", lastValidBytes)
        );
      }
    }

    ctx.progress({ percent: 100, message: "Hoàn tất tách PDF" });
    return {
      outputs,
      warnings: warnings.length > 0 ? warnings : undefined,
      summary: {
        vi: `Đã tách PDF (${totalPages} trang) thành ${outputs.length} tệp (chế độ ${opts.mode}).`,
        en: `Split PDF (${totalPages} pages) into ${outputs.length} files (${opts.mode} mode).`,
      },
      metadata: { mode: opts.mode, outputCount: outputs.length, sourcePages: totalPages },
    };
  },
});
