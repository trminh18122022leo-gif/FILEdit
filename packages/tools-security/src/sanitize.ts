import { PDFDocument, PDFName } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { wipePdfMetadata } from "./redact";
import { sanitizeOptionsSchema, sanitizeToolDescriptor, type SanitizeOptions } from "./sanitize.meta";

export { sanitizeOptionsSchema, type SanitizeOptions } from "./sanitize.meta";

export const sanitizeSecurityPlugin = defineTool<SanitizeOptions>({
  manifest: sanitizeToolDescriptor.manifest,
  options: sanitizeOptionsSchema,
  defaultOptions: sanitizeToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = sanitizeOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const srcDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    if (opts.flattenForms) {
      try {
        srcDoc.getForm().flatten();
      } catch {
        // no form present
      }
    }

    // Rebuilding into a fresh PDFDocument eliminates incremental updates, Names/EmbeddedFiles, OpenAction/JS
    const outDoc = await PDFDocument.create();
    const indices = srcDoc.getPageIndices();
    const copied = await outDoc.copyPages(srcDoc, indices);
    const removedActions: string[] = [];

    for (const page of copied) {
      if (opts.removeAnnotations) {
        page.node.delete(PDFName.of("Annots"));
      }
      if (opts.removeJavaScript) {
        page.node.delete(PDFName.of("AA"));
      }
      outDoc.addPage(page);
    }

    if (opts.removeJavaScript) {
      outDoc.catalog.delete(PDFName.of("OpenAction"));
      outDoc.catalog.delete(PDFName.of("AA"));
      removedActions.push("JavaScript/OpenAction");
    }
    if (opts.removeAttachments) {
      outDoc.catalog.delete(PDFName.of("Names"));
      outDoc.catalog.delete(PDFName.of("AF"));
      removedActions.push("EmbeddedFiles");
    }
    if (opts.removeBookmarks) {
      outDoc.catalog.delete(PDFName.of("Outlines"));
      removedActions.push("Outlines");
    }
    if (opts.removeMetadata) {
      wipePdfMetadata(outDoc);
      removedActions.push("Metadata");
    }

    const outBytes = await outDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`sanitized_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã khử sạch tài liệu (${removedActions.join(", ")}).`,
        en: `Sanitized PDF (${removedActions.join(", ")}).`,
      },
      metadata: {
        kind: "security.sanitize",
        removed: removedActions,
        pages: outDoc.getPageCount(),
      },
    };
  },
});
