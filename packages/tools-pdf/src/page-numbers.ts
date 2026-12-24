import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  pageNumbersOptionsSchema,
  pageNumbersToolDescriptor,
  type PageNumbersOptions,
} from "./page-numbers.meta";
import { checkAborted, embedVietnameseRegularFont, MM_TO_PT, sanitizeBaseName } from "./shared";

export { pageNumbersOptionsSchema, type PageNumbersOptions } from "./page-numbers.meta";

function toRoman(num: number): string {
  const table: Array<[number, string]> = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let n = Math.max(1, num);
  let out = "";
  for (const [val, sym] of table) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

function toAlpha(num: number): string {
  let n = Math.max(1, num);
  let out = "";
  while (n > 0) {
    n -= 1;
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26);
  }
  return out;
}

function formatNumber(val: number, opts: PageNumbersOptions): string {
  switch (opts.style) {
    case "roman-lower":
      return toRoman(val).toLowerCase();
    case "roman-upper":
      return toRoman(val);
    case "alpha-lower":
      return toAlpha(val).toLowerCase();
    case "alpha-upper":
      return toAlpha(val);
    case "bates":
      return `${opts.batesPrefix}${String(val).padStart(opts.batesDigits, "0")}${opts.batesSuffix}`;
    default:
      return String(val);
  }
}

export const pageNumbersPdfPlugin = defineTool<PageNumbersOptions>({
  ...pageNumbersToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = pageNumbersOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const font = await embedVietnameseRegularFont(pdfDoc);
    const pages = pdfDoc.getPages();
    const total = pages.length;
    const firstIdx = Math.max(0, opts.startPage - 1);
    const lastIdx = opts.endPage > 0 ? Math.min(total - 1, opts.endPage - 1) : total - 1;
    if (firstIdx > lastIdx) {
      throw new Error("Trang bắt đầu lớn hơn trang kết thúc.");
    }

    const margin = opts.marginMm * MM_TO_PT;
    const numberedTotal = lastIdx - firstIdx + 1;
    const totalLabel =
      opts.style === "bates" ? formatNumber(opts.startNumber + numberedTotal - 1, opts) : String(total);

    for (let i = firstIdx; i <= lastIdx; i++) {
      checkAborted(ctx.signal);
      const page = pages[i]!;
      const { width, height } = page.getSize();
      const seqNum = opts.startNumber + (i - firstIdx);
      const numStr = formatNumber(seqNum, opts);
      const label =
        opts.style === "bates"
          ? numStr
          : opts.format.replace(/\{num\}/gi, numStr).replace(/\{total\}/gi, totalLabel);

      const textW = font.widthOfTextAtSize(label, opts.fontSize);
      const x = opts.position.endsWith("left")
        ? margin
        : opts.position.endsWith("right")
          ? Math.max(margin, width - margin - textW)
          : (width - textW) / 2;
      const y = opts.position.startsWith("top") ? height - margin - opts.fontSize : margin;

      page.drawText(label, {
        x,
        y,
        size: opts.fontSize,
        font,
        color: rgb(0.22, 0.21, 0.2),
      });
      ctx.progress({ percent: Math.round(((i - firstIdx + 1) / numberedTotal) * 95) });
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-numbered.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã đánh số (${opts.style}) cho ${numberedTotal} trang PDF.`,
        en: `Added ${opts.style} page numbers to ${numberedTotal} page(s).`,
      },
      metadata: { style: opts.style, numberedPages: numberedTotal },
    };
  },
});
