import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  removeBlankOptionsSchema,
  removeBlankToolDescriptor,
  type RemoveBlankOptions,
} from "./remove-blank.meta";
import { analyzePagePixels, checkAborted, renderPdfPages, sanitizeBaseName } from "./shared";

export { removeBlankOptionsSchema, type RemoveBlankOptions } from "./remove-blank.meta";

export const removeBlankPdfPlugin = defineTool<RemoveBlankOptions>({
  ...removeBlankToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = removeBlankOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    ctx.progress({ percent: 15, message: "Đang quét độ phủ mực từng trang..." });
    const rendered = await renderPdfPages(bytes, 72);
    const blankPages: number[] = [];
    const keepIndices: number[] = [];

    for (const rp of rendered) {
      checkAborted(ctx.signal);
      const stats = analyzePagePixels(rp.image, opts.whiteLevel);
      if (stats.whiteRatio >= opts.sensitivity) {
        blankPages.push(rp.pageNumber);
      } else {
        keepIndices.push(rp.pageNumber - 1);
      }
    }

    if (keepIndices.length === 0) {
      if (opts.keepAtLeastOne && rendered.length > 0) {
        keepIndices.push(0);
      } else {
        throw new Error("Tất cả các trang đều bị phát hiện là trang trắng. Hãy tăng ngưỡng độ nhạy.");
      }
    }

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, keepIndices);
    for (const p of copied) out.addPage(p);
    const outBytes = await out.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-no-blanks.pdf`,
      "application/pdf",
      outBytes
    );

    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã xóa ${blankPages.length} trang trắng, giữ lại ${keepIndices.length}/${rendered.length} trang.`,
        en: `Removed ${blankPages.length} blank page(s), kept ${keepIndices.length}/${rendered.length}.`,
      },
      metadata: { removedPages: blankPages, pageCount: keepIndices.length },
    };
  },
});
