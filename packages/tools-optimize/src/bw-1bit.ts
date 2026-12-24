import { PDFDocument, PDFName, PDFNumber } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedRawBw1BitImage,
  gray8ToPackedBw1Bit,
  renderPdfPages,
  rgbaToGray8,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import { bw1BitOptionsSchema, bw1BitToolDescriptor, type Bw1BitOptions } from "./bw-1bit.meta";

export { bw1BitOptionsSchema, type Bw1BitOptions } from "./bw-1bit.meta";

export const bw1BitPdfPlugin = defineTool<Bw1BitOptions>({
  ...bw1BitToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = bw1BitOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    ctx.progress({ percent: 15, message: "Đang xử lý ảnh nhị phân 1-bit..." });
    const rendered = await renderPdfPages(bytes, opts.dpi);
    const outDoc = await PDFDocument.create();

    for (let i = 0; i < rendered.length; i++) {
      checkAborted(ctx.signal);
      const rp = rendered[i]!;
      const gray = rgbaToGray8(rp.image.data, rp.image.width, rp.image.height);
      const { packed } = gray8ToPackedBw1Bit(
        gray,
        rp.image.width,
        rp.image.height,
        opts.threshold,
        opts.dither
      );
      const imgRef = embedRawBw1BitImage(outDoc, packed, rp.image.width, rp.image.height);
      const page = outDoc.addPage([rp.widthPt, rp.heightPt]);
      const xObjName = "Im0";
      const resources = page.node.Resources() ?? outDoc.context.obj({});
      const xObjects = resources.lookup(PDFName.of("XObject")) ?? outDoc.context.obj({});
      (xObjects as unknown as { set: (k: PDFName, v: unknown) => void }).set(PDFName.of(xObjName), imgRef);
      resources.set(PDFName.of("XObject"), xObjects);
      page.node.set(PDFName.of("Resources"), resources);
      const stream = outDoc.context.flateStream(
        `q\n${rp.widthPt.toFixed(3)} 0 0 ${rp.heightPt.toFixed(3)} 0 0 cm\n/${xObjName} Do\nQ\n`
      );
      page.node.set(PDFName.of("Contents"), outDoc.context.register(stream));
      page.node.set(PDFName.of("MediaBox"), outDoc.context.obj([0, 0, PDFNumber.of(rp.widthPt), PDFNumber.of(rp.heightPt)]));
      ctx.progress({ percent: Math.round(30 + ((i + 1) / rendered.length) * 65) });
    }

    const outBytes = await outDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-bw-1bit.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã chuyển ${rendered.length} trang sang đen trắng chuẩn 1-bit (/BitsPerComponent 1).`,
        en: `Converted ${rendered.length} page(s) to true 1-bit B&W (/BitsPerComponent 1).`,
      },
      metadata: {
        colorSpace: "DeviceGray",
        bitsPerComponent: 1,
        threshold: opts.threshold,
        dither: opts.dither,
        pageCount: rendered.length,
      },
    };
  },
});
