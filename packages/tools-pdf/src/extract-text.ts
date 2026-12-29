import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { extractTextOptionsSchema, extractTextToolDescriptor, type ExtractTextOptions } from "./extract-text.meta";
import { checkAborted, extractPdfPagesText, sanitizeBaseName } from "./shared";

export { extractTextOptionsSchema, type ExtractTextOptions } from "./extract-text.meta";

export const pdfExtractTextPlugin = defineTool<ExtractTextOptions>({
  manifest: extractTextToolDescriptor.manifest,
  options: extractTextOptionsSchema,
  defaultOptions: extractTextToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = extractTextOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const pages = await extractPdfPagesText(bytes);
    const outText = pages
      .map((p) => (opts.includePageHeaders ? `=== Trang ${p.pageNumber} ===\n${p.text}` : p.text))
      .join("\n\n");
    const ref = await ctx.files.put(`${sanitizeBaseName(file.name)}.txt`, "text/plain", new TextEncoder().encode(outText));
    return {
      outputs: [ref],
      summary: { vi: `Đã trích xuất văn bản từ ${pages.length} trang (${outText.length} ký tự).`, en: `Extracted text from ${pages.length} page(s) (${outText.length} chars).` },
      metadata: { kind: "pdf.extract-text", pageCount: pages.length, charCount: outText.length },
    };
  },
});
