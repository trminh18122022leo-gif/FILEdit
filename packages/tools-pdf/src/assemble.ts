import { degrees, PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { assembleOptionsSchema, assembleToolDescriptor, type AssembleOptions } from "./assemble.meta";
import { checkAborted, embedAnyImageInPdf, PAPER_SIZES_PT } from "./shared";

export { assembleOptionsSchema, type AssembleOptions } from "./assemble.meta";

interface PageOrderItem {
  fileIndex: number;
  pageIndex: number; // 0-based
  rotate?: number;
}

const ACCEPTED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

export const assemblePdfPlugin = defineTool<AssembleOptions>({
  ...assembleToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    if (input.length === 0) {
      throw new Error("Vui lòng chọn ít nhất 1 tệp PDF hoặc ảnh để lắp ghép.");
    }
    const opts = assembleOptionsSchema.parse(options);
    const outDoc = await PDFDocument.create();

    const loadedSources: Array<
      | { kind: "pdf"; doc: PDFDocument; pageCount: number }
      | { kind: "image"; bytes: Uint8Array; mime: string }
    > = [];

    for (let i = 0; i < input.length; i++) {
      checkAborted(ctx.signal);
      const ref = input[i]!;
      const bytes = await ctx.files.getBytes(ref);
      const check = validateFileInput(bytes, ACCEPTED, ref.mime);
      if (!check.ok) {
        throw new Error(`Tệp thứ ${i + 1} không hợp lệ: ${check.error}`);
      }
      if (check.detectedMime === "application/pdf") {
        let srcDoc: PDFDocument;
        try {
          srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          throw new Error(
            /encrypt/i.test(msg)
              ? `Tệp thứ ${i + 1} đang mã hóa. Hãy mở khóa trước.`
              : `Tệp PDF thứ ${i + 1} bị hỏng cấu trúc.`
          );
        }
        loadedSources.push({ kind: "pdf", doc: srcDoc, pageCount: srcDoc.getPageCount() });
      } else {
        loadedSources.push({ kind: "image", bytes, mime: check.detectedMime });
      }
      ctx.progress({
        percent: Math.round(5 + ((i + 1) / input.length) * 35),
        message: `Đang nạp ${i + 1}/${input.length} tệp...`,
      });
    }

    let order: PageOrderItem[] = [];
    if (opts.pageOrder.trim()) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(opts.pageOrder);
      } catch {
        throw new Error("Cấu hình pageOrder không phải JSON hợp lệ.");
      }
      if (!Array.isArray(parsed)) {
        throw new Error("pageOrder phải là mảng JSON các mục {fileIndex, pageIndex, rotate}.");
      }
      order = parsed.map((item) => {
        const it = item as Partial<PageOrderItem>;
        if (typeof it.fileIndex !== "number" || typeof it.pageIndex !== "number") {
          throw new Error("Mỗi mục trong pageOrder cần fileIndex và pageIndex dạng số.");
        }
        return {
          fileIndex: it.fileIndex,
          pageIndex: it.pageIndex,
          rotate: typeof it.rotate === "number" ? it.rotate : 0,
        };
      });
    } else {
      for (let fi = 0; fi < loadedSources.length; fi++) {
        const src = loadedSources[fi]!;
        const count = src.kind === "pdf" ? src.pageCount : 1;
        for (let pi = 0; pi < count; pi++) {
          order.push({ fileIndex: fi, pageIndex: pi, rotate: 0 });
        }
      }
    }

    if (order.length === 0) {
      throw new Error("Không có trang nào để xuất.");
    }

    const a4 = PAPER_SIZES_PT.A4!;
    for (let i = 0; i < order.length; i++) {
      checkAborted(ctx.signal);
      const item = order[i]!;
      const src = loadedSources[item.fileIndex];
      if (!src) {
        throw new Error(`Chỉ số tệp không hợp lệ: ${item.fileIndex}.`);
      }

      if (src.kind === "pdf") {
        if (item.pageIndex < 0 || item.pageIndex >= src.pageCount) {
          throw new Error(`Chỉ số trang ${item.pageIndex + 1} vượt giới hạn tệp ${item.fileIndex + 1}.`);
        }
        const [copied] = await outDoc.copyPages(src.doc, [item.pageIndex]);
        const added = outDoc.addPage(copied!);
        if (item.rotate) {
          const cur = added.getRotation().angle;
          added.setRotation(degrees(((cur + item.rotate) % 360 + 360) % 360));
        }
      } else {
        const embedded = await embedAnyImageInPdf(outDoc, src.bytes, src.mime);
        const landscape = embedded.width > embedded.height;
        const pageW = landscape ? a4.height : a4.width;
        const pageH = landscape ? a4.width : a4.height;
        const page = outDoc.addPage([pageW, pageH]);
        const pad = 24;
        const scale = Math.min((pageW - pad * 2) / embedded.width, (pageH - pad * 2) / embedded.height);
        const w = embedded.width * scale;
        const h = embedded.height * scale;
        page.drawImage(embedded, {
          x: (pageW - w) / 2,
          y: (pageH - h) / 2,
          width: w,
          height: h,
        });
        if (item.rotate) {
          page.setRotation(degrees(((item.rotate % 360) + 360) % 360));
        }
      }

      ctx.progress({
        percent: Math.round(40 + ((i + 1) / order.length) * 52),
        message: `Đang lắp trang ${i + 1}/${order.length}...`,
      });
    }

    const cleanedName = Array.from(opts.outputName)
      .map((ch) => (ch.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(ch) ? "_" : ch))
      .join("")
      .trim();
    const safeName = cleanedName || "assembled.pdf";
    const finalName = safeName.toLowerCase().endsWith(".pdf") ? safeName : `${safeName}.pdf`;
    const outBytes = await outDoc.save();
    const outRef = await ctx.files.put(finalName, "application/pdf", outBytes);

    ctx.progress({ percent: 100, message: "Hoàn tất lắp ghép" });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã lắp ghép ${input.length} tệp thành ${outDoc.getPageCount()} trang PDF.`,
        en: `Assembled ${input.length} files into ${outDoc.getPageCount()} PDF pages.`,
      },
      metadata: { pageCount: outDoc.getPageCount(), fileCount: input.length },
    };
  },
});
