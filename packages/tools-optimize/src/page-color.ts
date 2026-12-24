import { PDFDocument, PDFName, PDFNumber } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedRawRgb8Image,
  hexToRgb01,
  renderPdfPages,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import {
  pageColorOptionsSchema,
  pageColorToolDescriptor,
  type PageColorOptions,
} from "./page-color.meta";

export { pageColorOptionsSchema, type PageColorOptions } from "./page-color.meta";

export const pageColorPdfPlugin = defineTool<PageColorOptions>({
  ...pageColorToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = pageColorOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const bg = hexToRgb01(opts.backgroundColor);
    const tintR = 1 - opts.strength + bg.r * opts.strength;
    const tintG = 1 - opts.strength + bg.g * opts.strength;
    const tintB = 1 - opts.strength + bg.b * opts.strength;

    const rendered = await renderPdfPages(bytes, opts.dpi);
    const outDoc = await PDFDocument.create();

    for (let i = 0; i < rendered.length; i++) {
      checkAborted(ctx.signal);
      const rp = rendered[i]!;
      const { width, height, data } = rp.image;
      const rgbBytes = new Uint8Array(width * height * 3);
      for (let p = 0; p < width * height; p++) {
        // Multiply blend preserves dark ink crispness while tinting bright paper background
        rgbBytes[p * 3] = Math.round((data[p * 4] ?? 255) * tintR);
        rgbBytes[p * 3 + 1] = Math.round((data[p * 4 + 1] ?? 255) * tintG);
        rgbBytes[p * 3 + 2] = Math.round((data[p * 4 + 2] ?? 255) * tintB);
      }
      const imgRef = embedRawRgb8Image(outDoc, rgbBytes, width, height);
      const page = outDoc.addPage([rp.widthPt, rp.heightPt]);
      const resources = page.node.Resources() ?? outDoc.context.obj({});
      const xObjects = resources.lookup(PDFName.of("XObject")) ?? outDoc.context.obj({});
      (xObjects as unknown as { set: (k: PDFName, v: unknown) => void }).set(PDFName.of("Im0"), imgRef);
      resources.set(PDFName.of("XObject"), xObjects);
      page.node.set(PDFName.of("Resources"), resources);
      const stream = outDoc.context.flateStream(
        `q\n${rp.widthPt.toFixed(3)} 0 0 ${rp.heightPt.toFixed(3)} 0 0 cm\n/Im0 Do\nQ\n`
      );
      page.node.set(PDFName.of("Contents"), outDoc.context.register(stream));
      page.node.set(PDFName.of("MediaBox"), outDoc.context.obj([0, 0, PDFNumber.of(rp.widthPt), PDFNumber.of(rp.heightPt)]));
      ctx.progress({ percent: Math.round(25 + ((i + 1) / rendered.length) * 70) });
    }

    const outBytes = await outDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-tinted.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã đổi màu nền ${rendered.length} trang sang ${opts.backgroundColor}.`,
        en: `Changed page background color to ${opts.backgroundColor} on ${rendered.length} page(s).`,
      },
      metadata: { backgroundColor: opts.backgroundColor, pageCount: rendered.length },
    };
  },
});
