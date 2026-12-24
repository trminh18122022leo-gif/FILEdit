import { PDFDocument, PDFName } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { metadataOptionsSchema, metadataToolDescriptor, type MetadataOptions } from "./metadata.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { metadataOptionsSchema, type MetadataOptions } from "./metadata.meta";

export const metadataPdfPlugin = defineTool<MetadataOptions>({
  ...metadataToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = metadataOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false, updateMetadata: false });

    if (opts.mode === "strip-all") {
      pdfDoc.setTitle("");
      pdfDoc.setAuthor("");
      pdfDoc.setSubject("");
      pdfDoc.setKeywords([]);
      pdfDoc.setCreator("");
      pdfDoc.setProducer("");
      // Remove Info dict reference from trailer and XMP Metadata from catalog
      pdfDoc.context.trailerInfo.Info = undefined;
      pdfDoc.catalog.delete(PDFName.of("Metadata"));
    } else {
      if (opts.title) pdfDoc.setTitle(opts.title);
      if (opts.author) pdfDoc.setAuthor(opts.author);
      if (opts.subject) pdfDoc.setSubject(opts.subject);
      if (opts.keywords) {
        pdfDoc.setKeywords(
          opts.keywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean)
        );
      }
      if (opts.creator) pdfDoc.setCreator(opts.creator);
      if (opts.producer) pdfDoc.setProducer(opts.producer);
    }

    const outBytes = await pdfDoc.save({ updateFieldAppearances: false });
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-${opts.mode === "strip-all" ? "clean" : "meta"}.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi:
          opts.mode === "strip-all"
            ? "Đã xóa sạch toàn bộ siêu dữ liệu Info & XMP."
            : "Đã cập nhật siêu dữ liệu tài liệu PDF.",
        en:
          opts.mode === "strip-all"
            ? "Stripped all Info & XMP metadata."
            : "Updated PDF document metadata.",
      },
      metadata: {
        mode: opts.mode,
        title: pdfDoc.getTitle() ?? "",
        author: pdfDoc.getAuthor() ?? "",
        subject: pdfDoc.getSubject() ?? "",
        keywords: pdfDoc.getKeywords() ?? "",
      },
    };
  },
});
