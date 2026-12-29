import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  extractTablesOptionsSchema,
  extractTablesToolDescriptor,
  type ExtractTablesOptions,
} from "./extract-tables.meta";
import { buildXlsxBytes, checkAborted, extractPageTextSpans, rowsToCsv, sanitizeBaseName } from "./shared";

export { extractTablesOptionsSchema, type ExtractTablesOptions } from "./extract-tables.meta";

export const pdfExtractTablesPlugin = defineTool<ExtractTablesOptions>({
  manifest: extractTablesToolDescriptor.manifest,
  options: extractTablesOptionsSchema,
  defaultOptions: extractTablesToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = extractTablesOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const spans = await extractPageTextSpans(bytes);
    const tableRows: string[][] = [];
    for (const s of spans) {
      const cells = s.text.split(/\s{2,}|\t+/).map((c) => c.trim()).filter(Boolean);
      if (cells.length >= 2) {
        tableRows.push(cells);
      }
    }

    const base = sanitizeBaseName(file.name);
    let outBytes: Uint8Array;
    let outName: string;
    let outMime: string;
    if (opts.format === "json") {
      outBytes = new TextEncoder().encode(JSON.stringify({ rows: tableRows }, null, 2));
      outName = `${base}_tables.json`;
      outMime = "application/json";
    } else if (opts.format === "xlsx") {
      outBytes = buildXlsxBytes(tableRows.length > 0 ? tableRows : [["No table detected"]], "Tables");
      outName = `${base}_tables.xlsx`;
      outMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    } else {
      outBytes = new TextEncoder().encode("\uFEFF" + rowsToCsv(tableRows));
      outName = `${base}_tables.csv`;
      outMime = "text/csv";
    }

    const ref = await ctx.files.put(outName, outMime, outBytes);
    return {
      outputs: [ref],
      summary: {
        vi: `Đã trích xuất ${tableRows.length} dòng bảng sang ${opts.format.toUpperCase()}.`,
        en: `Extracted ${tableRows.length} table row(s) to ${opts.format.toUpperCase()}.`,
      },
      metadata: { kind: "pdf.extract-tables", rowCount: tableRows.length, rows: tableRows },
    };
  },
});
