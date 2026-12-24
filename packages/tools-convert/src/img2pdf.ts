import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool, type FileRef } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedAnyImageInPdf,
  MM_TO_PT,
  PAPER_SIZES_PT,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import { img2pdfOptionsSchema, img2pdfToolDescriptor, type Img2PdfOptions } from "./img2pdf.meta";

export { img2pdfOptionsSchema, type Img2PdfOptions } from "./img2pdf.meta";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

async function addImagePage(
  pdfDoc: PDFDocument,
  bytes: Uint8Array,
  mime: string,
  opts: Img2PdfOptions
) {
  const img = await embedAnyImageInPdf(pdfDoc, bytes, mime);
  const margin = opts.marginMm * MM_TO_PT;
  if (opts.pageSize === "fit") {
    const pw = img.width + margin * 2;
    const ph = img.height + margin * 2;
    const page = pdfDoc.addPage([pw, ph]);
    page.drawImage(img, { x: margin, y: margin, width: img.width, height: img.height });
    return;
  }

  const base = PAPER_SIZES_PT[opts.pageSize]!;
  let pw = base.width;
  let ph = base.height;
  if (
    opts.orientation === "landscape" ||
    (opts.orientation === "auto" && img.width > img.height)
  ) {
    pw = Math.max(base.width, base.height);
    ph = Math.min(base.width, base.height);
  }
  const page = pdfDoc.addPage([pw, ph]);
  const availW = Math.max(10, pw - margin * 2);
  const availH = Math.max(10, ph - margin * 2);
  const scale = Math.min(availW / img.width, availH / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  page.drawImage(img, {
    x: (pw - dw) / 2,
    y: (ph - dh) / 2,
    width: dw,
    height: dh,
  });
}

export const img2pdfPlugin = defineTool<Img2PdfOptions>({
  ...img2pdfToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    if (input.length === 0) throw new Error("Vui lòng chọn ít nhất 1 tệp ảnh.");
    const opts = img2pdfOptionsSchema.parse(options);
    const outputs: FileRef[] = [];

    if (opts.combineFilesFirst || input.length === 1) {
      const pdfDoc = await PDFDocument.create();
      for (let i = 0; i < input.length; i++) {
        checkAborted(ctx.signal);
        const ref = input[i]!;
        const bytes = await ctx.files.getBytes(ref);
        const check = validateFileInput(bytes, ACCEPTED, ref.mime);
        if (!check.ok) throw new Error(`Ảnh thứ ${i + 1} không hợp lệ: ${check.error}`);
        await addImagePage(pdfDoc, bytes, check.detectedMime, opts);
        ctx.progress({ percent: Math.round(((i + 1) / input.length) * 90) });
      }
      const outBytes = await pdfDoc.save();
      const outName =
        input.length === 1 ? `${sanitizeBaseName(input[0]!.name)}.pdf` : "images-combined.pdf";
      outputs.push(await ctx.files.put(outName, "application/pdf", outBytes));
    } else {
      for (let i = 0; i < input.length; i++) {
        checkAborted(ctx.signal);
        const ref = input[i]!;
        const bytes = await ctx.files.getBytes(ref);
        const check = validateFileInput(bytes, ACCEPTED, ref.mime);
        if (!check.ok) throw new Error(`Ảnh thứ ${i + 1} không hợp lệ: ${check.error}`);
        const pdfDoc = await PDFDocument.create();
        await addImagePage(pdfDoc, bytes, check.detectedMime, opts);
        const outBytes = await pdfDoc.save();
        outputs.push(
          await ctx.files.put(`${sanitizeBaseName(ref.name)}.pdf`, "application/pdf", outBytes)
        );
        ctx.progress({ percent: Math.round(((i + 1) / input.length) * 95) });
      }
    }

    ctx.progress({ percent: 100 });
    return {
      outputs,
      summary: {
        vi: `Đã chuyển ${input.length} ảnh thành ${outputs.length} tệp PDF.`,
        en: `Converted ${input.length} image(s) into ${outputs.length} PDF file(s).`,
      },
      metadata: { imageCount: input.length, outputCount: outputs.length, pageSize: opts.pageSize },
    };
  },
});
