import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  headerFooterOptionsSchema,
  headerFooterToolDescriptor,
  type HeaderFooterOptions,
} from "./header-footer.meta";
import { checkAborted, embedVietnameseRegularFont, MM_TO_PT, sanitizeBaseName } from "./shared";

export { headerFooterOptionsSchema, type HeaderFooterOptions } from "./header-footer.meta";

export const headerFooterPdfPlugin = defineTool<HeaderFooterOptions>({
  ...headerFooterToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = headerFooterOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const font = await embedVietnameseRegularFont(pdfDoc);
    const pages = pdfDoc.getPages();
    const total = pages.length;
    const baseName = sanitizeBaseName(ref.name);
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
    const margin = opts.marginMm * MM_TO_PT;
    const color = rgb(0.34, 0.325, 0.306);

    const expand = (tpl: string, num: number) =>
      tpl
        .replace(/\{NUM\}/g, String(num))
        .replace(/\{CNT\}/g, String(total))
        .replace(/\{DATE\}/g, dateStr)
        .replace(/\{NAME\}/g, baseName);

    let applied = 0;
    for (let i = 0; i < total; i++) {
      checkAborted(ctx.signal);
      if (opts.skipFirstPage && i === 0) continue;
      const page = pages[i]!;
      const { width, height } = page.getSize();
      const num = i + 1;

      const drawSlot = (raw: string, align: "left" | "center" | "right", isTop: boolean) => {
        const text = expand(raw, num).trim();
        if (!text) return;
        const tw = font.widthOfTextAtSize(text, opts.fontSize);
        const x =
          align === "left"
            ? margin
            : align === "right"
              ? Math.max(margin, width - margin - tw)
              : (width - tw) / 2;
        const y = isTop ? height - margin - opts.fontSize : margin;
        page.drawText(text, { x, y, size: opts.fontSize, font, color });
      };

      drawSlot(opts.headerLeft, "left", true);
      drawSlot(opts.headerCenter, "center", true);
      drawSlot(opts.headerRight, "right", true);
      drawSlot(opts.footerLeft, "left", false);
      drawSlot(opts.footerCenter, "center", false);
      drawSlot(opts.footerRight, "right", false);
      applied += 1;
      ctx.progress({ percent: Math.round(((i + 1) / total) * 95) });
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(`${baseName}-header-footer.pdf`, "application/pdf", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã thêm đầu/chân trang cho ${applied}/${total} trang PDF.`,
        en: `Added header/footer to ${applied}/${total} PDF page(s).`,
      },
      metadata: { appliedPages: applied, totalPages: total },
    };
  },
});
