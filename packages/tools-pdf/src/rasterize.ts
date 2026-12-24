import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  rasterizeOptionsSchema,
  rasterizeToolDescriptor,
  type RasterizeOptions,
} from "./rasterize.meta";
import {
  checkAborted,
  encodeRgbaToFormat,
  renderPdfPages,
  sanitizeBaseName,
} from "./shared";

export { rasterizeOptionsSchema, type RasterizeOptions } from "./rasterize.meta";

export const rasterizePdfPlugin = defineTool<RasterizeOptions>({
  ...rasterizeToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = rasterizeOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    ctx.progress({ percent: 15, message: `Đang render trang ở ${opts.dpi} DPI...` });
    const rendered = await renderPdfPages(bytes, opts.dpi);
    const outDoc = await PDFDocument.create();

    for (let i = 0; i < rendered.length; i++) {
      checkAborted(ctx.signal);
      const rp = rendered[i]!;
      const imgBytes = await encodeRgbaToFormat(
        rp.image.data,
        rp.image.width,
        rp.image.height,
        opts.format,
        opts.quality
      );
      const embedded =
        opts.format === "jpeg" ? await outDoc.embedJpg(imgBytes) : await outDoc.embedPng(imgBytes);
      const page = outDoc.addPage([rp.widthPt, rp.heightPt]);
      page.drawImage(embedded, { x: 0, y: 0, width: rp.widthPt, height: rp.heightPt });
      ctx.progress({ percent: Math.round(35 + ((i + 1) / rendered.length) * 60) });
    }

    const outBytes = await outDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-rasterized.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã khóa cứng ${rendered.length} trang thành ảnh (${opts.dpi} DPI, ${opts.format.toUpperCase()}).`,
        en: `Rasterized ${rendered.length} page(s) (${opts.dpi} DPI, ${opts.format.toUpperCase()}).`,
      },
      metadata: { pageCount: rendered.length, dpi: opts.dpi, format: opts.format },
    };
  },
});
