import { PDFDocument, PDFName, PDFNumber } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedRawGray8Image,
  renderPdfPages,
  rgbaToGray8,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import {
  grayscaleOptionsSchema,
  grayscaleToolDescriptor,
  type GrayscaleOptions,
} from "./grayscale.meta";

export { grayscaleOptionsSchema, type GrayscaleOptions } from "./grayscale.meta";

function drawRawImageXObject(
  pdfDoc: PDFDocument,
  page: ReturnType<PDFDocument["addPage"]>,
  imgRef: ReturnType<typeof embedRawGray8Image>,
  widthPt: number,
  heightPt: number
) {
  const xObjName = "Im0";
  const resources = page.node.Resources() ?? pdfDoc.context.obj({});
  const xObjects = resources.lookup(PDFName.of("XObject")) ?? pdfDoc.context.obj({});
  (xObjects as unknown as { set: (k: PDFName, v: unknown) => void }).set(PDFName.of(xObjName), imgRef);
  resources.set(PDFName.of("XObject"), xObjects);
  page.node.set(PDFName.of("Resources"), resources);
  // Draw image covering full page using PDF operators
  const contentStream = pdfDoc.context.flateStream(
    `q\n${widthPt.toFixed(3)} 0 0 ${heightPt.toFixed(3)} 0 0 cm\n/${xObjName} Do\nQ\n`
  );
  const contentRef = pdfDoc.context.register(contentStream);
  page.node.set(PDFName.of("Contents"), contentRef);
  page.node.set(PDFName.of("MediaBox"), pdfDoc.context.obj([0, 0, PDFNumber.of(widthPt), PDFNumber.of(heightPt)]));
}

export const grayscalePdfPlugin = defineTool<GrayscaleOptions>({
  ...grayscaleToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = grayscaleOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    ctx.progress({ percent: 15, message: "Đang render trang PDF..." });
    const rendered = await renderPdfPages(bytes, opts.dpi);
    const outDoc = await PDFDocument.create();

    for (let i = 0; i < rendered.length; i++) {
      checkAborted(ctx.signal);
      const rp = rendered[i]!;
      const gray = rgbaToGray8(rp.image.data, rp.image.width, rp.image.height);
      const imgRef = embedRawGray8Image(outDoc, gray, rp.image.width, rp.image.height);
      const page = outDoc.addPage([rp.widthPt, rp.heightPt]);
      drawRawImageXObject(outDoc, page, imgRef, rp.widthPt, rp.heightPt);
      ctx.progress({ percent: Math.round(30 + ((i + 1) / rendered.length) * 65) });
    }

    const outBytes = await outDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-grayscale-8bit.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã chuyển ${rendered.length} trang sang thang xám 8-bit (/DeviceGray).`,
        en: `Converted ${rendered.length} page(s) to true 8-bit /DeviceGray.`,
      },
      metadata: { colorSpace: "DeviceGray", bitsPerComponent: 8, pageCount: rendered.length },
    };
  },
});
