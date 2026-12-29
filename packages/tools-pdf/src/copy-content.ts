import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  pdfCopyContentOptionsSchema,
  pdfCopyContentToolDescriptor,
  type PdfCopyContentOptions,
} from "./copy-content.meta";
import {
  buildDocxBytes,
  buildXlsxBytes,
  checkAborted,
  extractPageTextSpans,
  rowsToCsv,
  sanitizeBaseName,
} from "./shared";

export { pdfCopyContentOptionsSchema, type PdfCopyContentOptions } from "./copy-content.meta";

export interface ContentBlock {
  pageNumber: number;
  type: "heading" | "paragraph" | "list" | "table";
  text?: string;
  rows?: string[][];
}

export function segmentSpansIntoBlocks(spans: Awaited<ReturnType<typeof extractPageTextSpans>>): ContentBlock[] {
  const sizes = spans.map((s) => s.fontSize).sort((a, b) => a - b);
  const bodySize = sizes[Math.floor(sizes.length * 0.5)] ?? 12;
  const blocks: ContentBlock[] = [];
  let pendingTable: string[][] = [];
  let pendingTablePage = 1;

  const flushTable = () => {
    if (pendingTable.length >= 2) {
      blocks.push({ pageNumber: pendingTablePage, type: "table", rows: pendingTable });
    } else if (pendingTable.length === 1) {
      blocks.push({ pageNumber: pendingTablePage, type: "paragraph", text: pendingTable[0]!.join(" ") });
    }
    pendingTable = [];
  };

  for (const s of spans) {
    const cells = s.text.split(/\s{2,}|\t+/).map((c) => c.trim()).filter(Boolean);
    if (cells.length >= 3) {
      if (pendingTable.length === 0) pendingTablePage = s.pageNumber;
      pendingTable.push(cells);
      continue;
    }
    flushTable();
    if (/^([-•*+]|\d+[.)])\s+/.test(s.text)) {
      blocks.push({ pageNumber: s.pageNumber, type: "list", text: s.text.replace(/^([-•*+]|\d+[.)])\s+/, "") });
    } else if (s.fontSize >= bodySize + 2.5) {
      blocks.push({ pageNumber: s.pageNumber, type: "heading", text: s.text });
    } else {
      blocks.push({ pageNumber: s.pageNumber, type: "paragraph", text: s.text });
    }
  }
  flushTable();
  return blocks;
}

export const pdfCopyContentPlugin = defineTool<PdfCopyContentOptions>({
  manifest: pdfCopyContentToolDescriptor.manifest,
  options: pdfCopyContentOptionsSchema,
  defaultOptions: pdfCopyContentToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = pdfCopyContentOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const spans = await extractPageTextSpans(bytes);
    const allBlocks = segmentSpansIntoBlocks(spans);
    const blocks =
      opts.blockFilter === "all"
        ? allBlocks
        : allBlocks.filter((b) =>
            opts.blockFilter === "headings"
              ? b.type === "heading"
              : opts.blockFilter === "paragraphs"
                ? b.type === "paragraph"
                : opts.blockFilter === "lists"
                  ? b.type === "list"
                  : b.type === "table"
          );

    const base = sanitizeBaseName(file.name);
    let outBytes: Uint8Array;
    let outName: string;
    let outMime: string;

    if (opts.format === "json") {
      outBytes = new TextEncoder().encode(JSON.stringify({ blocks }, null, 2));
      outName = `${base}_blocks.json`;
      outMime = "application/json";
    } else if (opts.format === "csv") {
      const rows = blocks.flatMap((b) => (b.type === "table" && b.rows ? b.rows : [[b.type, b.text ?? ""]]));
      outBytes = new TextEncoder().encode("\uFEFF" + rowsToCsv(rows));
      outName = `${base}_blocks.csv`;
      outMime = "text/csv";
    } else if (opts.format === "xlsx") {
      const rows = blocks.flatMap((b) => (b.type === "table" && b.rows ? b.rows : [[b.type, b.text ?? ""]]));
      outBytes = buildXlsxBytes(rows.length > 0 ? rows : [["Empty"]], "FILEdit");
      outName = `${base}_content.xlsx`;
      outMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    } else if (opts.format === "docx") {
      outBytes = buildDocxBytes(blocks);
      outName = `${base}_content.docx`;
      outMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    } else if (opts.format === "text") {
      const text = blocks
        .map((b) => (b.type === "table" && b.rows ? b.rows.map((r) => r.join("\t")).join("\n") : b.text ?? ""))
        .join("\n\n");
      outBytes = new TextEncoder().encode(text);
      outName = `${base}_content.txt`;
      outMime = "text/plain";
    } else {
      const md = blocks
        .map((b) => {
          if (b.type === "heading") return `## ${b.text}`;
          if (b.type === "list") return `- ${b.text}`;
          if (b.type === "table" && b.rows && b.rows.length > 0) {
            const header = `| ${b.rows[0]!.join(" | ")} |`;
            const sep = `| ${b.rows[0]!.map(() => "---").join(" | ")} |`;
            const body = b.rows.slice(1).map((r) => `| ${r.join(" | ")} |`).join("\n");
            return [header, sep, body].filter(Boolean).join("\n");
          }
          return b.text ?? "";
        })
        .join("\n\n");
      outBytes = new TextEncoder().encode(md);
      outName = `${base}_content.md`;
      outMime = "text/markdown";
    }

    const ref = await ctx.files.put(outName, outMime, outBytes);
    return {
      outputs: [ref],
      summary: {
        vi: `Đã tách ${blocks.length} khối nội dung và xuất ${opts.format.toUpperCase()}.`,
        en: `Extracted ${blocks.length} content block(s) to ${opts.format.toUpperCase()}.`,
      },
      metadata: {
        kind: "pdf.copy-content",
        blockCount: blocks.length,
        blocks,
      },
    };
  },
});
