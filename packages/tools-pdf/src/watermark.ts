import { degrees, PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { watermarkOptionsSchema, watermarkToolDescriptor, type WatermarkOptions } from "./watermark.meta";
import {
  checkAborted,
  embedAnyImageInPdf,
  embedVietnameseRegularFont,
  hexToRgb01,
  sanitizeBaseName,
} from "./shared";

export { watermarkOptionsSchema, type WatermarkOptions } from "./watermark.meta";

function anchorCoords(
  pos: WatermarkOptions["position"],
  pageW: number,
  pageH: number,
  itemW: number,
  itemH: number
): Array<{ x: number; y: number }> {
  const pad = 28;
  if (pos === "tile") {
    const pts: Array<{ x: number; y: number }> = [];
    const stepX = Math.max(120, itemW + 60);
    const stepY = Math.max(120, itemH + 80);
    for (let y = pad; y < pageH; y += stepY) {
      for (let x = pad; x < pageW; x += stepX) {
        pts.push({ x, y });
      }
    }
    return pts;
  }

  let x = (pageW - itemW) / 2;
  let y = (pageH - itemH) / 2;
  if (pos.endsWith("left")) x = pad;
  if (pos.endsWith("right")) x = Math.max(pad, pageW - pad - itemW);
  if (pos.startsWith("top")) y = Math.max(pad, pageH - pad - itemH);
  if (pos.startsWith("bottom")) y = pad;
  return [{ x, y }];
}

function expandDynamicTokens(template: string, fileName: string): string {
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(
    2,
    "0"
  )}`;
  const base = sanitizeBaseName(fileName);
  return template
    .replace(/\{name\}/gi, base)
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{time\}/gi, timeStr);
}

export const watermarkPdfPlugin = defineTool<WatermarkOptions>({
  ...watermarkToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const pdfRef = input[0];
    if (!pdfRef) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = watermarkOptionsSchema.parse(options);
    const pdfBytes = await ctx.files.getBytes(pdfRef);
    const check = validateFileInput(pdfBytes, ["application/pdf"], pdfRef.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: false });
    const pages = pdfDoc.getPages();

    if (opts.mode === "image") {
      const imgRef = input[1];
      if (!imgRef) throw new Error("Vui lòng chọn thêm tệp ảnh (PNG/JPG/WEBP) thứ 2 để làm watermark.");
      const imgBytes = await ctx.files.getBytes(imgRef);
      const imgCheck = validateFileInput(imgBytes, ["image/png", "image/jpeg", "image/webp"], imgRef.mime);
      if (!imgCheck.ok) throw new Error(`Tệp ảnh watermark không hợp lệ: ${imgCheck.error}`);
      const embedded = await embedAnyImageInPdf(pdfDoc, imgBytes, imgCheck.detectedMime);

      for (let i = 0; i < pages.length; i++) {
        checkAborted(ctx.signal);
        const page = pages[i]!;
        const { width, height } = page.getSize();
        const drawW = width * opts.imageScale;
        const drawH = (embedded.height / embedded.width) * drawW;
        const anchors = anchorCoords(opts.position, width, height, drawW, drawH);
        for (const a of anchors) {
          page.drawImage(embedded, {
            x: a.x,
            y: a.y,
            width: drawW,
            height: drawH,
            opacity: opts.opacity,
            rotate: degrees(opts.angle),
          });
        }
        ctx.progress({ percent: Math.round(((i + 1) / pages.length) * 95) });
      }
    } else {
      const resolvedText = expandDynamicTokens(opts.text, pdfRef.name).trim();
      if (!resolvedText) throw new Error("Nội dung chữ watermark không được để trống.");
      // Only embed Noto Sans when non-ASCII characters are present (fast path keeps 100p watermark well under 3s!)
      const needsUnicode = /[^\x20-\x7E]/.test(resolvedText);
      const font = needsUnicode
        ? await embedVietnameseRegularFont(pdfDoc)
        : await pdfDoc.embedFont("Helvetica-Bold" as Parameters<PDFDocument["embedFont"]>[0]);
      const colorRgb = hexToRgb01(opts.color);
      const color = rgb(colorRgb.r, colorRgb.g, colorRgb.b);

      for (let i = 0; i < pages.length; i++) {
        checkAborted(ctx.signal);
        const page = pages[i]!;
        const { width, height } = page.getSize();
        const tw = font.widthOfTextAtSize(resolvedText, opts.fontSize);
        const th = opts.fontSize;
        const anchors = anchorCoords(opts.position, width, height, tw, th);
        for (const a of anchors) {
          page.drawText(resolvedText, {
            x: a.x,
            y: a.y,
            size: opts.fontSize,
            font,
            color,
            opacity: opts.opacity,
            rotate: degrees(opts.angle),
          });
        }
        ctx.progress({ percent: Math.round(((i + 1) / pages.length) * 95) });
      }
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(pdfRef.name)}-watermarked.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã đóng dấu mờ (${opts.mode}) trên ${pages.length} trang PDF.`,
        en: `Applied ${opts.mode} watermark to ${pages.length} PDF page(s).`,
      },
      metadata: {
        mode: opts.mode,
        position: opts.position,
        resolvedText: opts.mode === "text" ? expandDynamicTokens(opts.text, pdfRef.name) : undefined,
        pageCount: pages.length,
      },
    };
  },
});
