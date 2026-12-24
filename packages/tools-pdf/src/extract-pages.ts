import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool, type FileRef } from "@filedit/plugin-sdk";
import {
  extractPagesOptionsSchema,
  extractPagesToolDescriptor,
  type ExtractPagesOptions,
} from "./extract-pages.meta";
import { checkAborted, parsePageRange, sanitizeBaseName } from "./shared";

export { extractPagesOptionsSchema, type ExtractPagesOptions } from "./extract-pages.meta";

export const extractPagesPlugin = defineTool<ExtractPagesOptions>({
  ...extractPagesToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = extractPagesOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const indices = parsePageRange(opts.pages, src.getPageCount());
    const base = sanitizeBaseName(ref.name);
    const outputs: FileRef[] = [];

    if (opts.separateFiles) {
      for (let i = 0; i < indices.length; i++) {
        checkAborted(ctx.signal);
        const doc = await PDFDocument.create();
        const [p] = await doc.copyPages(src, [indices[i]!]);
        doc.addPage(p!);
        const outBytes = await doc.save();
        outputs.push(
          await ctx.files.put(`${base}-page-${indices[i]! + 1}.pdf`, "application/pdf", outBytes)
        );
        ctx.progress({ percent: Math.round(((i + 1) / indices.length) * 95) });
      }
    } else {
      const doc = await PDFDocument.create();
      const copied = await doc.copyPages(src, indices);
      for (const p of copied) doc.addPage(p);
      const outBytes = await doc.save();
      outputs.push(await ctx.files.put(`${base}-extracted.pdf`, "application/pdf", outBytes));
    }

    ctx.progress({ percent: 100 });
    return {
      outputs,
      summary: {
        vi: `Đã trích xuất ${indices.length} trang thành ${outputs.length} tệp PDF.`,
        en: `Extracted ${indices.length} pages into ${outputs.length} PDF file(s).`,
      },
      metadata: { extractedPages: indices.map((i) => i + 1), outputCount: outputs.length },
    };
  },
});
