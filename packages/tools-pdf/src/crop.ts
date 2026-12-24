import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { cropOptionsSchema, cropToolDescriptor, type CropOptions } from "./crop.meta";
import { analyzePagePixels, checkAborted, MM_TO_PT, renderPdfPages, sanitizeBaseName } from "./shared";

export { cropOptionsSchema, type CropOptions } from "./crop.meta";

export const cropPdfPlugin = defineTool<CropOptions>({
  ...cropToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = cropOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const pages = pdfDoc.getPages();

    if (opts.autoDetectMargins) {
      ctx.progress({ percent: 15, message: "Đang tự động phát hiện lề trắng..." });
      const rendered = await renderPdfPages(bytes, 72);
      const padPt = opts.paddingMm * MM_TO_PT;
      for (const rp of rendered) {
        checkAborted(ctx.signal);
        const page = pages[rp.pageNumber - 1]!;
        const analysis = analyzePagePixels(rp.image, 245);
        if (!analysis.bounds) continue;
        const scaleX = rp.widthPt / rp.image.width;
        const scaleY = rp.heightPt / rp.image.height;
        const media = page.getMediaBox();

        const x0 = Math.max(media.x, media.x + analysis.bounds.minX * scaleX - padPt);
        const x1 = Math.min(media.x + media.width, media.x + (analysis.bounds.maxX + 1) * scaleX + padPt);
        // Canvas Y is top-down; PDF Y is bottom-up
        const y1 = Math.min(media.y + media.height, media.y + rp.heightPt - analysis.bounds.minY * scaleY + padPt);
        const y0 = Math.max(media.y, media.y + rp.heightPt - (analysis.bounds.maxY + 1) * scaleY - padPt);
        const w = Math.max(10, x1 - x0);
        const h = Math.max(10, y1 - y0);
        page.setCropBox(x0, y0, w, h);
        page.setMediaBox(x0, y0, w, h);
      }
    } else {
      const top = opts.topMm * MM_TO_PT;
      const right = opts.rightMm * MM_TO_PT;
      const bottom = opts.bottomMm * MM_TO_PT;
      const left = opts.leftMm * MM_TO_PT;
      for (const page of pages) {
        const media = page.getMediaBox();
        const newW = media.width - left - right;
        const newH = media.height - top - bottom;
        if (newW < 20 || newH < 20) {
          throw new Error("Thông số cắt lề quá lớn làm kích thước trang nhỏ hơn 20 pt.");
        }
        page.setCropBox(media.x + left, media.y + bottom, newW, newH);
        page.setMediaBox(media.x + left, media.y + bottom, newW, newH);
      }
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(`${sanitizeBaseName(ref.name)}-cropped.pdf`, "application/pdf", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: opts.autoDetectMargins
          ? `Đã tự động cắt lề trắng cho ${pages.length} trang PDF.`
          : `Đã cắt lề thủ công cho ${pages.length} trang PDF.`,
        en: opts.autoDetectMargins
          ? `Auto-cropped white margins on ${pages.length} page(s).`
          : `Cropped margins on ${pages.length} page(s).`,
      },
      metadata: { pageCount: pages.length, autoDetect: opts.autoDetectMargins },
    };
  },
});
