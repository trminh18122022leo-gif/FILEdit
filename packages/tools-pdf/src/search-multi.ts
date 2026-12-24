import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  searchMultiOptionsSchema,
  searchMultiToolDescriptor,
  type SearchMultiOptions,
} from "./search-multi.meta";
import { checkAborted, extractPdfPagesText } from "./shared";

export { searchMultiOptionsSchema, type SearchMultiOptions } from "./search-multi.meta";

export interface SearchMatchRecord {
  fileIndex: number;
  fileName: string;
  pageNumber: number;
  matchCount: number;
  snippet: string;
}

function stripDiacritics(input: string): string {
  return input
    .replace(/[đĐ]/g, (ch) => (ch === "Đ" ? "D" : "d"))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function csvCell(val: string | number): string {
  const s = String(val).replace(/"/g, '""');
  return `"${s}"`;
}

export const searchMultiPdfPlugin = defineTool<SearchMultiOptions>({
  ...searchMultiToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    if (input.length === 0) throw new Error("Vui lòng chọn ít nhất 1 tệp PDF để tìm kiếm.");
    const opts = searchMultiOptionsSchema.parse(options);
    const rawQuery = opts.query.trim();
    if (!rawQuery) throw new Error("Vui lòng nhập từ khóa cần tìm.");

    const needle = opts.diacriticInsensitive ? stripDiacritics(rawQuery) : rawQuery;
    const escaped = escapeRegex(needle);
    const pattern = opts.wholeWord
      ? `(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`
      : escaped;
    const flags = opts.caseSensitive ? "gu" : "giu";
    const regex = new RegExp(pattern, flags);

    const matches: SearchMatchRecord[] = [];
    let totalOccurrences = 0;

    for (let fi = 0; fi < input.length; fi++) {
      checkAborted(ctx.signal);
      const ref = input[fi]!;
      const bytes = await ctx.files.getBytes(ref);
      const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
      if (!check.ok) throw new Error(`Tệp thứ ${fi + 1} không hợp lệ: ${check.error}`);

      const pages = await extractPdfPagesText(bytes);
      for (const page of pages) {
        checkAborted(ctx.signal);
        const haystack = opts.diacriticInsensitive ? stripDiacritics(page.text) : page.text;
        regex.lastIndex = 0;
        const hits = [...haystack.matchAll(regex)];
        if (hits.length > 0) {
          const firstIdx = hits[0]!.index ?? 0;
          const start = Math.max(0, firstIdx - 36);
          const end = Math.min(page.text.length, firstIdx + rawQuery.length + 54);
          const snippet = `${start > 0 ? "…" : ""}${page.text.slice(start, end)}${
            end < page.text.length ? "…" : ""
          }`;
          matches.push({
            fileIndex: fi,
            fileName: ref.name,
            pageNumber: page.pageNumber,
            matchCount: hits.length,
            snippet,
          });
          totalOccurrences += hits.length;
        }
      }
      ctx.progress({ percent: Math.round(((fi + 1) / input.length) * 95) });
    }

    const reportBytes =
      opts.outputFormat === "csv"
        ? new TextEncoder().encode(
            [
              "fileName,pageNumber,matchCount,snippet",
              ...matches.map(
                (m) =>
                  `${csvCell(m.fileName)},${m.pageNumber},${m.matchCount},${csvCell(m.snippet)}`
              ),
            ].join("\n")
          )
        : new TextEncoder().encode(
            JSON.stringify({ query: rawQuery, totalOccurrences, fileCount: input.length, matches }, null, 2)
          );

    const outRef = await ctx.files.put(
      `search-results.${opts.outputFormat}`,
      opts.outputFormat === "csv" ? "text/csv" : "application/json",
      reportBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Tìm thấy ${totalOccurrences} kết quả tại ${matches.length} trang trên ${input.length} tệp PDF.`,
        en: `Found ${totalOccurrences} match(es) across ${matches.length} page(s) in ${input.length} PDF(s).`,
      },
      metadata: {
        kind: "search-multi",
        query: rawQuery,
        totalOccurrences,
        matches,
      },
    };
  },
});
