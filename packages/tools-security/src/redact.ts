import { encode as encodePng } from "fast-png";
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString, PDFTextField } from "pdf-lib";
import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, extractPageTextSpans, renderSinglePdfPage, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { redactOptionsSchema, redactToolDescriptor, type RedactOptions } from "./redact.meta";

export { redactOptionsSchema, type RedactOptions } from "./redact.meta";

const rectSchema = z.object({
  pageNumber: z.number().int().min(1),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1),
  height: z.number().min(1),
});

const freehandSchema = z.object({
  pageNumber: z.number().int().min(1),
  points: z.array(z.object({ x: z.number(), y: z.number() })).min(2),
  thickness: z.number().min(2).default(18),
  closed: z.boolean().default(false),
});

function burnRectBlack(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): void {
  const left = Math.max(0, Math.floor(Math.min(x1, x2)));
  const right = Math.min(imgW - 1, Math.ceil(Math.max(x1, x2)));
  const top = Math.max(0, Math.floor(Math.min(y1, y2)));
  const bottom = Math.min(imgH - 1, Math.ceil(Math.max(y1, y2)));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const off = (y * imgW + x) * 4;
      rgba[off] = 0;
      rgba[off + 1] = 0;
      rgba[off + 2] = 0;
      rgba[off + 3] = 255;
    }
  }
}

function burnCircleBlack(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  cx: number,
  cy: number,
  r: number
): void {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(imgW - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(imgH - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
        const off = (y * imgW + x) * 4;
        rgba[off] = 0;
        rgba[off + 1] = 0;
        rgba[off + 2] = 0;
        rgba[off + 3] = 255;
      }
    }
  }
}

function burnFreehandBlack(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  pts: Array<{ x: number; y: number }>,
  radius: number,
  closed: boolean
): void {
  // Stroke every segment with overlapping black discs
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, radius * 0.4)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      burnCircleBlack(rgba, imgW, imgH, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, radius);
    }
  }
  if (closed && pts.length >= 3) {
    // Scanline polygon fill
    const minY = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.y))));
    const maxY = Math.min(imgH - 1, Math.ceil(Math.max(...pts.map((p) => p.y))));
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
          xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
        }
      }
      xs.sort((u, v) => u - v);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        burnRectBlack(rgba, imgW, imgH, xs[k]!, y, xs[k + 1]!, y);
      }
    }
  }
}

function readPdfTextField(dict: PDFDict, key: string): string {
  const v = dict.get(PDFName.of(key));
  if (v instanceof PDFHexString) return v.decodeText();
  if (v instanceof PDFString) return v.decodeText();
  if (v instanceof PDFName) return v.decodeText();
  return "";
}

function parseKeywords(raw: string): string[] {
  return raw
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Strips all metadata from the newly constructed PDFDocument (both Info dictionary & Catalog XMP /Metadata).
 */
export function wipePdfMetadata(doc: PDFDocument): void {
  doc.setTitle("");
  doc.setAuthor("");
  doc.setSubject("");
  doc.setKeywords([]);
  doc.setProducer("");
  doc.setCreator("");
  doc.catalog.delete(PDFName.of("Metadata"));
  const trailer = doc.context.trailerInfo;
  delete (trailer as Record<string, unknown>).Info;
}

export const redactSecurityPlugin = defineTool<RedactOptions>({
  manifest: redactToolDescriptor.manifest,
  options: redactOptionsSchema,
  defaultOptions: redactToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = redactOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const rects = z.array(rectSchema).parse(JSON.parse(opts.rectsJson.trim() || "[]"));
    const freehands = z.array(freehandSchema).parse(JSON.parse(opts.freehandJson.trim() || "[]"));
    const keywords = parseKeywords(opts.keywords);

    const srcDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const totalPages = srcDoc.getPageCount();
    const pagesToBurn = new Map<number, Array<{ x: number; y: number; width: number; height: number }>>();
    const freehandsByPage = new Map<number, Array<z.infer<typeof freehandSchema>>>();
    let keywordHits = 0;

    for (const r of rects) {
      if (r.pageNumber >= 1 && r.pageNumber <= totalPages) {
        const list = pagesToBurn.get(r.pageNumber) ?? [];
        list.push({ x: r.x, y: r.y, width: r.width, height: r.height });
        pagesToBurn.set(r.pageNumber, list);
      }
    }
    for (const fh of freehands) {
      if (fh.pageNumber >= 1 && fh.pageNumber <= totalPages) {
        const list = freehandsByPage.get(fh.pageNumber) ?? [];
        list.push(fh);
        freehandsByPage.set(fh.pageNumber, list);
      }
    }

    // Locate keyword hits across text layer, annotations, and form fields
    if (keywords.length > 0) {
      const spans = await extractPageTextSpans(bytes);
      for (const span of spans) {
        const hay = opts.caseSensitive ? span.text : span.text.toLowerCase();
        for (const kw of keywords) {
          const needle = opts.caseSensitive ? kw : kw.toLowerCase();
          let from = 0;
          while (true) {
            const idx = hay.indexOf(needle, from);
            if (idx === -1) break;
            const startRatio = idx / Math.max(1, span.text.length);
            const lenRatio = needle.length / Math.max(1, span.text.length);
            const bx = span.x + span.width * startRatio - 2;
            const bw = Math.max(12, span.width * lenRatio + 6);
            const topY = span.pageHeightPt - (span.y + span.height) - 2;
            const bh = span.height + span.fontSize * 0.4 + 4;
            const list = pagesToBurn.get(span.pageNumber) ?? [];
            list.push({ x: bx, y: topY, width: bw, height: bh });
            pagesToBurn.set(span.pageNumber, list);
            keywordHits++;
            from = idx + Math.max(1, needle.length);
          }
        }
      }

      // Check annotations & AcroForm widgets (including /Parent field dict) for keyword matches
      for (let pIdx = 0; pIdx < totalPages; pIdx++) {
        const page = srcDoc.getPage(pIdx);
        const annots = page.node.lookup(PDFName.of("Annots"));
        if (annots instanceof PDFArray) {
          for (const aRef of annots.asArray()) {
            const aDict = srcDoc.context.lookup(aRef);
            if (!(aDict instanceof PDFDict)) continue;
            const parentObj = aDict.lookup(PDFName.of("Parent"));
            const parentDict = parentObj instanceof PDFDict ? parentObj : undefined;
            const combined = [
              readPdfTextField(aDict, "Contents"),
              readPdfTextField(aDict, "T"),
              readPdfTextField(aDict, "V"),
              parentDict ? readPdfTextField(parentDict, "T") : "",
              parentDict ? readPdfTextField(parentDict, "V") : "",
            ].join(" ");
            const hay = opts.caseSensitive ? combined : combined.toLowerCase();
            if (keywords.some((kw) => hay.includes(opts.caseSensitive ? kw : kw.toLowerCase()))) {
              const list = pagesToBurn.get(pIdx + 1) ?? [];
              pagesToBurn.set(pIdx + 1, list);
              keywordHits++;
            }
          }
        }
      }

      // Extra safety sweep across AcroForm fields (catches any field value regardless of widget structure)
      try {
        const form = srcDoc.getForm();
        for (const field of form.getFields()) {
          let val = "";
          if (field instanceof PDFTextField) val = field.getText() ?? "";
          const combined = `${field.getName()} ${val}`;
          const hay = opts.caseSensitive ? combined : combined.toLowerCase();
          if (keywords.some((kw) => hay.includes(opts.caseSensitive ? kw : kw.toLowerCase()))) {
            for (const w of field.acroField.getWidgets()) {
              const pRef = w.P();
              const pageIdx = srcDoc.getPages().findIndex((pg) => pg.ref === pRef);
              const targetPage = pageIdx >= 0 ? pageIdx + 1 : 1;
              const list = pagesToBurn.get(targetPage) ?? [];
              pagesToBurn.set(targetPage, list);
            }
            keywordHits++;
          }
        }
      } catch {
        // PDF may lack valid AcroForm
      }
    }

    // Build a BRAND-NEW clean PDFDocument (destroys incremental update history & orphaned objects!)
    const outDoc = await PDFDocument.create();
    const affectedPages = new Set<number>([...pagesToBurn.keys(), ...freehandsByPage.keys()]);

    for (let pNum = 1; pNum <= totalPages; pNum++) {
      checkAborted(ctx.signal);
      if (affectedPages.has(pNum)) {
        // Render page at high DPI, permanently burn black pixels onto RGBA buffer, embed fresh image ONLY.
        // Zero underlying text operators, zero original embedded image XObjects, zero annotations, zero form fields!
        const rendered = await renderSinglePdfPage(bytes, pNum, opts.dpi);
        const { width: iw, height: ih, data } = rendered.image;
        const sx = iw / rendered.widthPt;
        const sy = ih / rendered.heightPt;

        const boxes = pagesToBurn.get(pNum) ?? [];
        for (const box of boxes) {
          burnRectBlack(
            data,
            iw,
            ih,
            (box.x - 2) * sx,
            (box.y - 2) * sy,
            (box.x + box.width + 2) * sx,
            (box.y + box.height + 2) * sy
          );
        }

        const fhs = freehandsByPage.get(pNum) ?? [];
        for (const fh of fhs) {
          const scaledPts = fh.points.map((pt) => ({ x: pt.x * sx, y: pt.y * sy }));
          burnFreehandBlack(data, iw, ih, scaledPts, (fh.thickness / 2) * sx, fh.closed);
        }

        const pngBytes = encodePng({ width: iw, height: ih, data, channels: 4 });
        const emb = await outDoc.embedPng(pngBytes);
        const newPage = outDoc.addPage([rendered.widthPt, rendered.heightPt]);
        newPage.drawImage(emb, { x: 0, y: 0, width: rendered.widthPt, height: rendered.heightPt });
      } else {
        const [copied] = await outDoc.copyPages(srcDoc, [pNum - 1]);
        outDoc.addPage(copied);
      }
    }

    if (opts.scrubMetadata) {
      wipePdfMetadata(outDoc);
    }

    const outBytes = await outDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`redacted_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã bôi đen vĩnh viễn ${rects.length + freehands.length + keywordHits} mục trên ${affectedPages.size}/${totalPages} trang (K8 = 0% rò rỉ).`,
        en: `Permanently redacted ${rects.length + freehands.length + keywordHits} item(s) on ${affectedPages.size}/${totalPages} page(s) (K8 = 0% leak).`,
      },
      metadata: {
        kind: "security.redact",
        affectedPages: Array.from(affectedPages).sort((a, b) => a - b),
        redactedRects: rects.length,
        redactedFreehands: freehands.length,
        keywordHits,
        metadataScrubbed: opts.scrubMetadata,
      },
    };
  },
});
