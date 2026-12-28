import {
  PDFArray,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  rgb,
  type PDFDict,
  type PDFPage,
} from "pdf-lib";
import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  editAnnotateOptionsSchema,
  editAnnotateToolDescriptor,
  type EditAnnotateOptions,
} from "./edit-annotate.meta";
import {
  checkAborted,
  embedVietnameseFontFamily,
  extractPageTextSpans,
  hexToRgb01,
  sanitizeBaseName,
} from "./shared";

export { editAnnotateOptionsSchema, type EditAnnotateOptions } from "./edit-annotate.meta";

const annotationItemSchema = z.object({
  type: z.enum(["highlight", "text-note", "ink", "stamp", "underline", "strikeout"]),
  pageNumber: z.number().int().min(1).default(1),
  targetText: z.string().optional(),
  contents: z.string().default(""),
  author: z.string().default("FILEdit"),
  stampName: z.enum(["Approved", "Draft", "Confidential", "Reviewed", "Custom"]).default("Approved"),
  stampLabel: z.string().default("Đã duyệt"),
  color: z.string().default("#F59E0B"),
  opacity: z.number().min(0.1).max(1).default(0.45),
  x: z.number().default(50),
  y: z.number().default(100),
  width: z.number().min(4).default(180),
  height: z.number().min(4).default(24),
  strokeWidth: z.number().min(0.5).max(20).default(2.5),
  inkPoints: z.array(z.array(z.object({ x: z.number(), y: z.number() })).min(2)).optional(),
});

type AnnotationItem = z.infer<typeof annotationItemSchema>;

function pdfDateNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `D:${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function appendAnnot(pdfDoc: PDFDocument, page: PDFPage, annotDict: PDFDict): void {
  const ref = pdfDoc.context.register(annotDict);
  const existing = page.node.lookup(PDFName.of("Annots"));
  if (existing instanceof PDFArray) {
    existing.push(ref);
  } else {
    page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([ref]));
  }
}

async function createStampAppearanceRef(
  pdfDoc: PDFDocument,
  width: number,
  height: number,
  label: string,
  hexColor: string
) {
  const miniDoc = await PDFDocument.create();
  const { bold } = await embedVietnameseFontFamily(miniDoc, "be-vietnam-pro", { subset: true });
  const p = miniDoc.addPage([width, height]);
  const { r, g, b } = hexToRgb01(hexColor);
  const col = rgb(r, g, b);
  p.drawRectangle({
    x: 2,
    y: 2,
    width: Math.max(4, width - 4),
    height: Math.max(4, height - 4),
    borderColor: col,
    borderWidth: 2,
    color: rgb(1, 1, 1),
    opacity: 0.15,
  });
  const baseSize = Math.min(20, height * 0.5);
  const tw = bold.widthOfTextAtSize(label, baseSize);
  const size = tw > width - 14 ? (baseSize * (width - 14)) / tw : baseSize;
  const finalW = bold.widthOfTextAtSize(label, size);
  p.drawText(label, {
    x: Math.max(6, (width - finalW) / 2),
    y: Math.max(4, (height - size * 0.72) / 2),
    size,
    font: bold,
    color: col,
  });
  const miniBytes = await miniDoc.save();
  const [embedded] = await pdfDoc.embedPdf(miniBytes, [0]);
  return embedded!.ref;
}

export const editAnnotatePlugin = defineTool<EditAnnotateOptions>({
  manifest: editAnnotateToolDescriptor.manifest,
  options: editAnnotateOptionsSchema,
  defaultOptions: editAnnotateToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = editAnnotateOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const validation = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!validation.ok) {
      throw new Error(validation.error ?? "Tệp PDF không hợp lệ.");
    }
    checkAborted(ctx.signal);

    let items: AnnotationItem[];
    if (opts.annotationsJson.trim()) {
      const parsed = JSON.parse(opts.annotationsJson) as unknown;
      items = z.array(annotationItemSchema).min(1).parse(parsed);
    } else {
      items = [
        {
          type: opts.annotationType,
          pageNumber: opts.pageNumber,
          targetText: opts.targetText.trim() || undefined,
          contents: opts.contents,
          author: opts.author,
          stampName: opts.stampName,
          stampLabel: opts.stampLabel,
          color: opts.color,
          opacity: opts.opacity,
          x: opts.x,
          y: opts.y,
          width: opts.width,
          height: opts.height,
          strokeWidth: 2.5,
        },
      ];
    }

    ctx.progress({ percent: 15, message: "Đang nạp tài liệu PDF..." });
    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const totalPages = pdfDoc.getPageCount();

    // Auto-locate targetText coordinates via pdfjs-dist when requested
    const pagesNeedingSpans = new Set<number>();
    for (const item of items) {
      if (item.targetText && item.pageNumber >= 1 && item.pageNumber <= totalPages) {
        pagesNeedingSpans.add(item.pageNumber);
      }
    }
    const spans =
      pagesNeedingSpans.size > 0
        ? await extractPageTextSpans(bytes, Array.from(pagesNeedingSpans))
        : [];

    const subtypes: string[] = [];
    const modifiedPages = new Set<number>();
    const modDate = PDFString.of(pdfDateNow());

    for (const item of items) {
      checkAborted(ctx.signal);
      if (item.pageNumber < 1 || item.pageNumber > totalPages) continue;
      const page = pdfDoc.getPage(item.pageNumber - 1);
      const { height: pageH } = page.getSize();
      const { r, g, b } = hexToRgb01(item.color);
      const colorArr = [PDFNumber.of(r), PDFNumber.of(g), PDFNumber.of(b)];

      // Resolve PDF bottom-left rect
      let x1 = item.x;
      let y2 = pageH - item.y;
      let x2 = x1 + item.width;
      let y1 = y2 - item.height;

      if (item.targetText) {
        const needle = item.targetText.toLowerCase();
        const match = spans.find(
          (s) => s.pageNumber === item.pageNumber && s.text.toLowerCase().includes(needle)
        );
        if (match) {
          const idx = match.text.toLowerCase().indexOf(needle);
          const ratioStart = idx / Math.max(1, match.text.length);
          const ratioLen = needle.length / Math.max(1, match.text.length);
          x1 = match.x + match.width * ratioStart;
          x2 = x1 + Math.max(12, match.width * ratioLen);
          y1 = match.y - match.fontSize * 0.2;
          y2 = match.y + match.height;
        }
      }

      if (x2 < x1) [x1, x2] = [x2, x1];
      if (y2 < y1) [y1, y2] = [y2, y1];
      const rect = [x1, y1, x2, y2].map((n) => PDFNumber.of(Number(n.toFixed(2))));

      if (item.type === "highlight" || item.type === "underline" || item.type === "strikeout") {
        const subtype =
          item.type === "highlight"
            ? "Highlight"
            : item.type === "underline"
              ? "Underline"
              : "StrikeOut";
        // ISO 32000-1 QuadPoints: upper-left, upper-right, lower-left, lower-right
        const quadPoints = [x1, y2, x2, y2, x1, y1, x2, y1].map((n) =>
          PDFNumber.of(Number(n.toFixed(2)))
        );
        appendAnnot(
          pdfDoc,
          page,
          pdfDoc.context.obj({
            Type: PDFName.of("Annot"),
            Subtype: PDFName.of(subtype),
            Rect: rect,
            QuadPoints: quadPoints,
            C: colorArr,
            CA: PDFNumber.of(item.opacity),
            Contents: PDFHexString.fromText(item.contents || item.targetText || ""),
            T: PDFHexString.fromText(item.author),
            M: modDate,
            F: PDFNumber.of(4),
          })
        );
        subtypes.push(subtype);
      } else if (item.type === "text-note") {
        const noteRect = [x1, y2 - 24, x1 + 24, y2].map((n) => PDFNumber.of(Number(n.toFixed(2))));
        appendAnnot(
          pdfDoc,
          page,
          pdfDoc.context.obj({
            Type: PDFName.of("Annot"),
            Subtype: PDFName.of("Text"),
            Name: PDFName.of("Comment"),
            Rect: noteRect,
            C: colorArr,
            Contents: PDFHexString.fromText(item.contents || "Ghi chú"),
            T: PDFHexString.fromText(item.author),
            M: modDate,
            Open: false,
            F: PDFNumber.of(4),
          })
        );
        subtypes.push("Text");
      } else if (item.type === "ink") {
        const strokes =
          item.inkPoints && item.inkPoints.length > 0
            ? item.inkPoints
            : [
                [
                  { x: x1, y: item.y + item.height / 2 },
                  { x: x1 + item.width * 0.35, y: item.y },
                  { x: x1 + item.width * 0.7, y: item.y + item.height },
                  { x: x2, y: item.y + item.height * 0.3 },
                ],
              ];
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        const inkList = strokes.map((stroke) => {
          const flat: PDFNumber[] = [];
          for (const pt of stroke) {
            const pdfX = Number(pt.x.toFixed(2));
            const pdfY = Number((pageH - pt.y).toFixed(2));
            minX = Math.min(minX, pdfX);
            minY = Math.min(minY, pdfY);
            maxX = Math.max(maxX, pdfX);
            maxY = Math.max(maxY, pdfY);
            flat.push(PDFNumber.of(pdfX), PDFNumber.of(pdfY));
          }
          return flat;
        });
        const pad = item.strokeWidth + 2;
        const inkRect = [minX - pad, minY - pad, maxX + pad, maxY + pad].map((n) =>
          PDFNumber.of(Number(n.toFixed(2)))
        );
        appendAnnot(
          pdfDoc,
          page,
          pdfDoc.context.obj({
            Type: PDFName.of("Annot"),
            Subtype: PDFName.of("Ink"),
            Rect: inkRect,
            InkList: inkList,
            BS: { W: PDFNumber.of(item.strokeWidth), S: PDFName.of("S") },
            C: colorArr,
            CA: PDFNumber.of(item.opacity),
            Contents: PDFHexString.fromText(item.contents || "Nét vẽ tay"),
            T: PDFHexString.fromText(item.author),
            M: modDate,
            F: PDFNumber.of(4),
          })
        );
        subtypes.push("Ink");
      } else if (item.type === "stamp") {
        const sw = Math.max(80, x2 - x1);
        const sh = Math.max(30, y2 - y1);
        const stampRect = [x1, y1, x1 + sw, y1 + sh].map((n) => PDFNumber.of(Number(n.toFixed(2))));
        const label =
          item.stampLabel.trim() ||
          (item.stampName === "Approved"
            ? "Đã duyệt"
            : item.stampName === "Draft"
              ? "Bản nháp"
              : item.stampName === "Confidential"
                ? "Bảo mật"
                : item.stampName);
        const apRef = await createStampAppearanceRef(pdfDoc, sw, sh, label, item.color);
        appendAnnot(
          pdfDoc,
          page,
          pdfDoc.context.obj({
            Type: PDFName.of("Annot"),
            Subtype: PDFName.of("Stamp"),
            Name: PDFName.of(item.stampName === "Custom" ? "Draft" : item.stampName),
            Rect: stampRect,
            C: colorArr,
            CA: PDFNumber.of(item.opacity),
            Contents: PDFHexString.fromText(item.contents || label),
            T: PDFHexString.fromText(item.author),
            M: modDate,
            F: PDFNumber.of(4),
            AP: { N: apRef },
          })
        );
        subtypes.push("Stamp");
      }

      modifiedPages.add(item.pageNumber);
    }

    ctx.progress({ percent: 85, message: "Đang ghi chú thích chuẩn PDF..." });
    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const outName = `annotated_${sanitizeBaseName(file.name)}.pdf`;
    const ref = await ctx.files.put(outName, "application/pdf", outBytes);
    ctx.progress({ percent: 100, message: "Hoàn tất" });

    return {
      outputs: [ref],
      summary: {
        vi: `Đã gắn ${subtypes.length} chú thích chuẩn PDF (${Array.from(new Set(subtypes)).join(", ")}) trên ${modifiedPages.size} trang.`,
        en: `Added ${subtypes.length} standard PDF annotation(s) (${Array.from(new Set(subtypes)).join(", ")}) on ${modifiedPages.size} page(s).`,
      },
      metadata: {
        kind: "edit.annotate",
        annotationCount: subtypes.length,
        subtypes,
        modifiedPages: Array.from(modifiedPages).sort((a, b) => a - b),
      },
    };
  },
});
