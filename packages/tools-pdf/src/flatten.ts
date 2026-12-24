import { PDFArray, PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { flattenOptionsSchema, flattenToolDescriptor, type FlattenOptions } from "./flatten.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { flattenOptionsSchema, type FlattenOptions } from "./flatten.meta";

export const flattenPdfPlugin = defineTool<FlattenOptions>({
  ...flattenToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = flattenOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    let flattenedFieldCount = 0;
    let removedAnnotCount = 0;

    if (opts.flattenForms) {
      try {
        const form = pdfDoc.getForm();
        const fields = form.getFields();
        flattenedFieldCount = fields.length;
        if (fields.length > 0) {
          form.flatten();
        }
        // Ensure AcroForm dictionary removed if empty
        pdfDoc.catalog.delete(PDFName.of("AcroForm"));
      } catch {
        // No AcroForm present or non-standard form; proceed safely
      }
    }

    if (opts.removeAnnotations) {
      for (const page of pdfDoc.getPages()) {
        const annotsObj = page.node.lookup(PDFName.of("Annots"));
        if (!(annotsObj instanceof PDFArray)) continue;
        const kept: unknown[] = [];
        for (let i = 0; i < annotsObj.size(); i++) {
          const itemRef = annotsObj.get(i);
          const dict = page.node.context.lookup(itemRef);
          if (dict instanceof PDFDict) {
            const sub = dict.lookup(PDFName.of("Subtype"));
            if (opts.keepLinks && sub === PDFName.of("Link")) {
              kept.push(itemRef);
              continue;
            }
          }
          removedAnnotCount += 1;
        }
        if (kept.length === 0) {
          page.node.delete(PDFName.of("Annots"));
        } else {
          const nextArr = page.node.context.obj([]);
          for (const k of kept) nextArr.push(k as Parameters<typeof nextArr.push>[0]);
          page.node.set(PDFName.of("Annots"), nextArr);
        }
      }
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-flattened.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã làm phẳng ${flattenedFieldCount} trường biểu mẫu và loại bỏ ${removedAnnotCount} chú thích tương tác.`,
        en: `Flattened ${flattenedFieldCount} form field(s) and removed ${removedAnnotCount} interactive annotation(s).`,
      },
      metadata: { flattenedFieldCount, removedAnnotCount },
    };
  },
});
