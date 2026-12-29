import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { segmentSpansIntoBlocks } from "./copy-content";
import { toMarkdownOptionsSchema, toMarkdownToolDescriptor, type ToMarkdownOptions } from "./to-markdown.meta";
import { checkAborted, extractPageTextSpans, sanitizeBaseName } from "./shared";

export { toMarkdownOptionsSchema, type ToMarkdownOptions } from "./to-markdown.meta";

export const pdfToMarkdownPlugin = defineTool<ToMarkdownOptions>({
  manifest: toMarkdownToolDescriptor.manifest,
  options: toMarkdownOptionsSchema,
  defaultOptions: toMarkdownToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = toMarkdownOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const spans = await extractPageTextSpans(bytes);
    const blocks = segmentSpansIntoBlocks(spans);
    const parts: string[] = [];
    let lastPage = 1;
    for (const b of blocks) {
      if (opts.includePageBreaks && b.pageNumber !== lastPage) {
        parts.push("---");
        lastPage = b.pageNumber;
      }
      if (b.type === "heading") parts.push(`## ${b.text}`);
      else if (b.type === "list") parts.push(`- ${b.text}`);
      else if (b.type === "table" && b.rows && b.rows.length > 0) {
        parts.push(
          [
            `| ${b.rows[0]!.join(" | ")} |`,
            `| ${b.rows[0]!.map(() => "---").join(" | ")} |`,
            ...b.rows.slice(1).map((r) => `| ${r.join(" | ")} |`),
          ].join("\n")
        );
      } else {
        parts.push(b.text ?? "");
      }
    }
    const md = parts.join("\n\n");
    const ref = await ctx.files.put(`${sanitizeBaseName(file.name)}.md`, "text/markdown", new TextEncoder().encode(md));
    return {
      outputs: [ref],
      summary: { vi: `Đã chuyển ${blocks.length} khối nội dung sang Markdown.`, en: `Converted ${blocks.length} block(s) to Markdown.` },
      metadata: { kind: "pdf.to-markdown", blockCount: blocks.length, charCount: md.length },
    };
  },
});
