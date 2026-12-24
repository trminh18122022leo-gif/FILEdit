import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  printWizardOptionsSchema,
  printWizardToolDescriptor,
  type PrintWizardOptions,
} from "./print-wizard.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { printWizardOptionsSchema, type PrintWizardOptions } from "./print-wizard.meta";

export const printWizardPdfPlugin = defineTool<PrintWizardOptions>({
  ...printWizardToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = printWizardOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const total = src.getPageCount();
    const oddIndices: number[] = [];
    const evenIndices: number[] = [];
    for (let i = 0; i < total; i++) {
      if (i % 2 === 0) oddIndices.push(i);
      else evenIndices.push(i);
    }

    const oddDoc = await PDFDocument.create();
    const oddCopied = await oddDoc.copyPages(src, oddIndices);
    for (const p of oddCopied) oddDoc.addPage(p);
    const oddBytes = await oddDoc.save();

    const evenDoc = await PDFDocument.create();
    const evenOrder = opts.reverseEvenPages ? [...evenIndices].reverse() : evenIndices;
    if (opts.padOddTotal && total % 2 === 1 && opts.reverseEvenPages) {
      const lastSize = src.getPage(total - 1).getSize();
      evenDoc.addPage([lastSize.width, lastSize.height]);
    }
    if (evenOrder.length > 0) {
      const evenCopied = await evenDoc.copyPages(src, evenOrder);
      for (const p of evenCopied) evenDoc.addPage(p);
    }
    if (opts.padOddTotal && total % 2 === 1 && !opts.reverseEvenPages) {
      const lastSize = src.getPage(total - 1).getSize();
      evenDoc.addPage([lastSize.width, lastSize.height]);
    }
    const base = sanitizeBaseName(ref.name);
    const oddRef = await ctx.files.put(`${base}-step1-odd-pages.pdf`, "application/pdf", oddBytes);
    const outputs = [oddRef];
    if (evenDoc.getPageCount() > 0) {
      const evenBytes = await evenDoc.save();
      outputs.push(await ctx.files.put(`${base}-step2-even-pages.pdf`, "application/pdf", evenBytes));
    }

    ctx.progress({ percent: 100 });
    return {
      outputs,
      summary: {
        vi: `Đã tạo bộ in 2 mặt thủ công: Bước 1 (${oddDoc.getPageCount()} trang lẻ)${evenDoc.getPageCount() > 0 ? ` và Bước 2 (${evenDoc.getPageCount()} trang chẵn)` : ""}.`,
        en: `Prepared manual duplex print files: Step 1 (${oddDoc.getPageCount()} odd)${evenDoc.getPageCount() > 0 ? ` & Step 2 (${evenDoc.getPageCount()} even)` : ""}.`,
      },
      metadata: {
        kind: "print-wizard",
        totalPages: total,
        oddPageCount: oddDoc.getPageCount(),
        evenPageCount: evenDoc.getPageCount(),
        reverseEvenPages: opts.reverseEvenPages,
        steps: [
          "Bước 1: Mở tệp step1-odd-pages.pdf và in toàn bộ các mặt lẻ.",
          "Bước 2: Lấy nguyên xấp giấy vừa in, lật mặt và nạp lại vào khay giấy theo hướng máy in.",
          opts.reverseEvenPages
            ? "Bước 3: Mở tệp step2-even-pages.pdf (đã đảo thứ tự sẵn) và bấm in."
            : "Bước 3: Mở tệp step2-even-pages.pdf (thứ tự xuôi) và bấm in.",
        ],
      },
    };
  },
});
