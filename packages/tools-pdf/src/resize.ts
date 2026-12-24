import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { resizeOptionsSchema, resizeToolDescriptor, type ResizeOptions } from "./resize.meta";
import { checkAborted, MM_TO_PT, PAPER_SIZES_PT, sanitizeBaseName } from "./shared";

export { resizeOptionsSchema, type ResizeOptions } from "./resize.meta";

export const resizePdfPlugin = defineTool<ResizeOptions>({
  ...resizeToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = resizeOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const out = await PDFDocument.create();
    const baseSize =
      opts.paperSize === "Custom"
        ? { width: opts.customWidthMm * MM_TO_PT, height: opts.customHeightMm * MM_TO_PT }
        : PAPER_SIZES_PT[opts.paperSize]!;

    const srcPages = src.getPages();
    for (let i = 0; i < srcPages.length; i++) {
      checkAborted(ctx.signal);
      const sp = srcPages[i]!;
      const { width: sw, height: sh } = sp.getSize();
      const embedded = await out.embedPage(sp);

      let tw = baseSize.width;
      let th = baseSize.height;
      if (opts.orientation === "landscape" || (opts.orientation === "auto" && sw > sh && tw < th)) {
        [tw, th] = [Math.max(tw, th), Math.min(tw, th)];
      } else if (opts.orientation === "portrait" || (opts.orientation === "auto" && sw <= sh && tw > th)) {
        [tw, th] = [Math.min(tw, th), Math.max(tw, th)];
      }

      const page = out.addPage([tw, th]);
      if (opts.fitMode === "stretch") {
        page.drawPage(embedded, { x: 0, y: 0, width: tw, height: th });
      } else {
        const scale =
          opts.fitMode === "cover" ? Math.max(tw / sw, th / sh) : Math.min(tw / sw, th / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        page.drawPage(embedded, { x: (tw - dw) / 2, y: (th - dh) / 2, width: dw, height: dh });
      }
      ctx.progress({ percent: Math.round(((i + 1) / srcPages.length) * 95) });
    }

    const outBytes = await out.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-${opts.paperSize.toLowerCase()}.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã đổi khổ ${srcPages.length} trang sang ${opts.paperSize}.`,
        en: `Resized ${srcPages.length} page(s) to ${opts.paperSize}.`,
      },
      metadata: { paperSize: opts.paperSize, pageCount: srcPages.length },
    };
  },
});
