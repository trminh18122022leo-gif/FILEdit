import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  removePagesOptionsSchema,
  removePagesToolDescriptor,
  type RemovePagesOptions,
} from "./remove-pages.meta";
import { checkAborted, parsePageRange, sanitizeBaseName } from "./shared";

export { removePagesOptionsSchema, type RemovePagesOptions } from "./remove-pages.meta";

export const removePagesPlugin = defineTool<RemovePagesOptions>({
  ...removePagesToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = removePagesOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const total = src.getPageCount();
    const toRemove = new Set(parsePageRange(opts.pages, total));
    const keep = Array.from({ length: total }, (_, i) => i).filter((i) => !toRemove.has(i));
    if (keep.length === 0) {
      throw new Error("Không thể xóa toàn bộ trang của tài liệu PDF.");
    }

    ctx.progress({ percent: 50, message: "Đang tạo PDF mới..." });
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, keep);
    for (const p of copied) out.addPage(p);
    const outBytes = await out.save();
    const outRef = await ctx.files.put(`${sanitizeBaseName(ref.name)}-removed.pdf`, "application/pdf", outBytes);

    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã xóa ${toRemove.size} trang, còn lại ${keep.length} trang.`,
        en: `Removed ${toRemove.size} pages, kept ${keep.length} pages.`,
      },
      metadata: { removedCount: toRemove.size, pageCount: keep.length },
    };
  },
});
