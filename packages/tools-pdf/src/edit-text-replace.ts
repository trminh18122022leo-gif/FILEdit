import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  editTextReplaceOptionsSchema,
  editTextReplaceToolDescriptor,
  type EditTextReplaceOptions,
} from "./edit-text-replace.meta";
import {
  checkAborted,
  embedVietnameseFontFamily,
  extractPageTextSpans,
  hexToRgb01,
  parsePageRange,
  renderSinglePdfPage,
  sanitizeBaseName,
  type PdfTextSpan,
  type RgbaImage,
} from "./shared";

export { editTextReplaceOptionsSchema, type EditTextReplaceOptions } from "./edit-text-replace.meta";

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

/**
 * Samples the median background color from a 3px perimeter ring outside the text box,
 * excluding dark ink outliers below the 75th luminance percentile.
 */
function sampleBackgroundColor(
  image: RgbaImage,
  span: PdfTextSpan,
  coverX: number,
  coverY: number,
  coverW: number,
  coverH: number
): { r: number; g: number; b: number; hex: string } {
  const scaleX = image.width / span.pageWidthPt;
  const scaleY = image.height / span.pageHeightPt;

  const pxLeft = Math.max(0, Math.floor(coverX * scaleX) - 5);
  const pxRight = Math.min(image.width - 1, Math.ceil((coverX + coverW) * scaleX) + 5);
  const pxTop = Math.max(0, Math.floor((span.pageHeightPt - (coverY + coverH)) * scaleY) - 5);
  const pxBottom = Math.min(image.height - 1, Math.ceil((span.pageHeightPt - coverY) * scaleY) + 5);

  const innerLeft = pxLeft + 3;
  const innerRight = Math.max(innerLeft, pxRight - 3);
  const innerTop = pxTop + 3;
  const innerBottom = Math.max(innerTop, pxBottom - 3);

  const samples: Array<{ r: number; g: number; b: number; lum: number }> = [];
  for (let y = pxTop; y <= pxBottom; y++) {
    for (let x = pxLeft; x <= pxRight; x++) {
      const inInner = x > innerLeft && x < innerRight && y > innerTop && y < innerBottom;
      if (inInner) continue;
      const off = (y * image.width + x) * 4;
      const r = image.data[off] ?? 255;
      const g = image.data[off + 1] ?? 255;
      const b = image.data[off + 2] ?? 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      samples.push({ r, g, b, lum });
    }
  }

  if (samples.length === 0) {
    return { r: 255, g: 255, b: 255, hex: "#ffffff" };
  }

  samples.sort((a, b) => a.lum - b.lum);
  const q75 = samples[Math.floor(samples.length * 0.75)]!.lum;
  const bright = samples.filter((s) => s.lum >= q75 - 20);
  const pool = bright.length > 0 ? bright : samples;

  const rs = pool.map((s) => s.r).sort((a, b) => a - b);
  const gs = pool.map((s) => s.g).sort((a, b) => a - b);
  const bs = pool.map((s) => s.b).sort((a, b) => a - b);
  const mid = Math.floor(pool.length / 2);
  const r = rs[mid] ?? 255;
  const g = gs[mid] ?? 255;
  const b = bs[mid] ?? 255;
  return { r, g, b, hex: rgbToHex(r, g, b) };
}

export const editTextReplacePlugin = defineTool<EditTextReplaceOptions>({
  manifest: editTextReplaceToolDescriptor.manifest,
  options: editTextReplaceOptionsSchema,
  defaultOptions: editTextReplaceToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = editTextReplaceOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const validation = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!validation.ok) {
      throw new Error(validation.error ?? "Tệp PDF không hợp lệ.");
    }
    checkAborted(ctx.signal);

    ctx.progress({ percent: 10, message: "Đang quét tọa độ chữ gốc..." });
    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const totalPages = pdfDoc.getPageCount();
    const targetPages =
      opts.pageRange.trim().toLowerCase() === "all" || !opts.pageRange.trim()
        ? Array.from({ length: totalPages }, (_, i) => i + 1)
        : parsePageRange(opts.pageRange, totalPages);

    const spans = await extractPageTextSpans(bytes, targetPages);
    const needle = opts.caseSensitive ? opts.findText : opts.findText.toLowerCase();

    const matchedByPage = new Map<number, PdfTextSpan[]>();
    for (const span of spans) {
      const hay = opts.caseSensitive ? span.text : span.text.toLowerCase();
      if (hay.includes(needle)) {
        const list = matchedByPage.get(span.pageNumber) ?? [];
        list.push(span);
        matchedByPage.set(span.pageNumber, list);
      }
    }

    if (matchedByPage.size === 0) {
      throw new Error(`Không tìm thấy đoạn chữ "${opts.findText}" trong các trang đã chọn.`);
    }

    const { regular, bold } = await embedVietnameseFontFamily(pdfDoc, opts.fontFamily, {
      subset: true,
    });
    const { r: tr, g: tg, b: tb } = hexToRgb01(opts.textColor);
    const textCol = rgb(tr, tg, tb);

    let replacementsCount = 0;
    let scaledCount = 0;
    const sampledBackgrounds: Array<{ pageNumber: number; text: string; hex: string }> = [];

    for (const [pageNumber, pageSpans] of Array.from(matchedByPage.entries()).sort((a, b) => a[0] - b[0])) {
      checkAborted(ctx.signal);
      ctx.progress({
        percent: 25 + Math.round((pageNumber / Math.max(1, totalPages)) * 55),
        message: `Đang lấy mẫu nền & thay chữ trang ${pageNumber}...`,
      });
      const rendered = await renderSinglePdfPage(bytes, pageNumber, 144);
      const page = pdfDoc.getPage(pageNumber - 1);

      for (const span of pageSpans) {
        const hay = opts.caseSensitive ? span.text : span.text.toLowerCase();
        const isBold = /bold|black|heavy|semibold/i.test(span.fontName);
        const font = isBold ? bold : regular;
        const idx = hay.indexOf(needle);
        if (idx === -1) continue;

        const isFullLine = idx === 0 && opts.findText.length >= span.text.length - 1;
        const coverX = span.x - 1.5;
        const coverY = span.y - span.fontSize * 0.25;
        const coverW = span.width + 3;
        const coverH = span.height + span.fontSize * 0.32;

        const bg = sampleBackgroundColor(rendered.image, span, coverX, coverY, coverW, coverH);
        sampledBackgrounds.push({ pageNumber, text: span.text.slice(0, 32), hex: bg.hex });

        const nextLineText = isFullLine
          ? opts.replaceText
          : span.text.slice(0, idx) + opts.replaceText + span.text.slice(idx + opts.findText.length);

        page.drawRectangle({
          x: coverX,
          y: coverY,
          width: coverW,
          height: coverH,
          color: rgb(bg.r / 255, bg.g / 255, bg.b / 255),
        });

        let drawSize = span.fontSize;
        if (opts.fitWidth && nextLineText.length > 0) {
          const allowedW = Math.min(span.pageWidthPt - span.x - 18, Math.max(span.width * 1.15, span.width + 36));
          const naturalW = font.widthOfTextAtSize(nextLineText, drawSize);
          if (naturalW > allowedW && allowedW > 12) {
            drawSize = Math.max(6, (drawSize * allowedW) / naturalW);
            scaledCount += 1;
          }
        }

        if (nextLineText.length > 0) {
          page.drawText(nextLineText, {
            x: span.x,
            y: span.y,
            size: drawSize,
            font,
            color: textCol,
          });
        }
        replacementsCount += 1;
      }
    }

    const warnings = [
      "Chế độ Sửa chữ mức 1 (in-place theo tọa độ). Tính năng tự dồn dòng đoạn văn (Reflow) thuộc bản nâng cao.",
    ];
    if (scaledCount > 0) {
      warnings.push(`Đã tự thu nhỏ cỡ chữ ở ${scaledCount} vị trí để tránh tràn khung cũ.`);
    }

    ctx.progress({ percent: 90, message: "Đang lưu PDF..." });
    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const outName = `replaced_${sanitizeBaseName(file.name)}.pdf`;
    const ref = await ctx.files.put(outName, "application/pdf", outBytes);
    ctx.progress({ percent: 100, message: "Hoàn tất" });

    return {
      outputs: [ref],
      summary: {
        vi: `Đã thay thế ${replacementsCount} dòng chữ (mức 1 — tự lấy mẫu màu nền).`,
        en: `Replaced ${replacementsCount} text line(s) (Level 1 — background color sampled).`,
      },
      warnings,
      metadata: {
        kind: "edit.text-replace",
        mode: "level-1-in-place",
        replacementsCount,
        scaledCount,
        modifiedPages: Array.from(matchedByPage.keys()).sort((a, b) => a - b),
        sampledBackgrounds,
        reflowNotice: "Paragraph reflow (edit.text-reflow) belongs to the advanced edition.",
      },
    };
  },
});
