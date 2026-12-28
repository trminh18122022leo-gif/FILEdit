import {
  degrees,
  PDFArray,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setFillingRgbColor,
  closePath,
  fill,
  lineTo,
  moveTo,
  concatTransformationMatrix,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  editEditorOptionsSchema,
  editEditorToolDescriptor,
  type EditEditorOptions,
} from "./edit-editor.meta";
import {
  checkAborted,
  embedAnyImageInPdf,
  embedVietnameseFontFamily,
  hexToRgb01,
  parseEditorObjects,
  sanitizeBaseName,
  STAMP_PRESET_LABELS,
  type EditorObject,
  type VietnameseFontFamily,
} from "./shared";

export { editEditorOptionsSchema, type EditEditorOptions } from "./edit-editor.meta";

function rgbColor(hex: string) {
  const { r, g, b } = hexToRgb01(hex);
  return rgb(r, g, b);
}

function pdfDateNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `D:${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function decodeDataUrl(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1 || !dataUrl.startsWith("data:")) {
    throw new Error("Dữ liệu ảnh không hợp lệ (cần data URL base64).");
  }
  const b64 = dataUrl.slice(commaIdx + 1);
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Given a top-left origin box (x, y, w, h) on a page of height `pageH` rotated clockwise
 * by `rotationDeg` around its center, returns the PDF bottom-left origin point (rx, ry)
 * corresponding to the rotated rectangle's local bottom-left corner (0, 0).
 */
function rotatedBoxOrigin(
  x: number,
  y: number,
  w: number,
  h: number,
  pageH: number,
  rotationDeg: number
): { rx: number; ry: number; cx: number; cy: number; pdfAngleRad: number } {
  const cx = x + w / 2;
  const cy = pageH - (y + h / 2);
  const pdfAngleRad = (-rotationDeg * Math.PI) / 180;
  const cos = Math.cos(pdfAngleRad);
  const sin = Math.sin(pdfAngleRad);
  const dx = -w / 2;
  const dy = -h / 2;
  return {
    rx: cx + dx * cos - dy * sin,
    ry: cy + dx * sin + dy * cos,
    cx,
    cy,
    pdfAngleRad,
  };
}

function rotatePointAround(
  px: number,
  py: number,
  cx: number,
  cy: number,
  rad: number
): { x: number; y: number } {
  const dx = px - cx;
  const dy = py - cy;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

function attachStickyNoteAnnot(
  pdfDoc: PDFDocument,
  page: PDFPage,
  rect: [number, number, number, number],
  text: string,
  author: string,
  hexColor: string
): void {
  const { r, g, b } = hexToRgb01(hexColor);
  const annotDict = pdfDoc.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Text"),
    Name: PDFName.of("Comment"),
    Rect: rect.map((n) => PDFNumber.of(Number(n.toFixed(2)))),
    Contents: PDFHexString.fromText(text),
    T: PDFHexString.fromText(author || "FILEdit"),
    M: PDFString.of(pdfDateNow()),
    C: [PDFNumber.of(r), PDFNumber.of(g), PDFNumber.of(b)],
    Open: false,
    F: PDFNumber.of(4),
  });
  const ref = pdfDoc.context.register(annotDict);
  const existing = page.node.lookup(PDFName.of("Annots"));
  if (existing instanceof PDFArray) {
    existing.push(ref);
  } else {
    page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([ref]));
  }
}

export const editEditorPlugin = defineTool<EditEditorOptions>({
  manifest: editEditorToolDescriptor.manifest,
  options: editEditorOptionsSchema,
  defaultOptions: editEditorToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = editEditorOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const validation = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!validation.ok) {
      throw new Error(validation.error ?? "Tệp PDF không hợp lệ.");
    }
    checkAborted(ctx.signal);

    let objects: EditorObject[] = parseEditorObjects(opts.editorSpecJson);
    if (objects.length === 0 && opts.quickText.trim()) {
      objects = [
        {
          id: "quick-1",
          type: "text",
          pageNumber: opts.quickPage,
          zIndex: 0,
          x: 56,
          y: 120,
          width: 300,
          height: 30,
          rotation: 0,
          opacity: 1,
          text: opts.quickText.trim(),
          fontFamily: opts.fontFamily,
          fontSize: 16,
          bold: false,
          color: "#1C1917",
        },
      ];
    }

    ctx.progress({ percent: 15, message: "Đang mở tài liệu PDF..." });
    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const totalPages = pdfDoc.getPageCount();

    // Group strictly by pages that actually have objects — untouched pages stay 100% identical!
    const byPage = new Map<number, EditorObject[]>();
    for (const obj of objects) {
      if (obj.pageNumber < 1 || obj.pageNumber > totalPages) continue;
      const list = byPage.get(obj.pageNumber) ?? [];
      list.push(obj);
      byPage.set(obj.pageNumber, list);
    }

    // Lazily embed ONLY the Vietnamese font families referenced by edited objects (subset: true)
    const fontCache = new Map<VietnameseFontFamily, { regular: PDFFont; bold: PDFFont }>();
    const ensureFont = async (family: VietnameseFontFamily) => {
      const existing = fontCache.get(family);
      if (existing) return existing;
      const embedded = await embedVietnameseFontFamily(pdfDoc, family, { subset: true });
      fontCache.set(family, embedded);
      return embedded;
    };

    const editedPages: number[] = [];
    let processedObjects = 0;
    const pageEntries = Array.from(byPage.entries()).sort((a, b) => a[0] - b[0]);

    for (const [pageNumber, pageObjs] of pageEntries) {
      checkAborted(ctx.signal);
      const page = pdfDoc.getPage(pageNumber - 1);
      const { height: pageH } = page.getSize();
      const sorted = [...pageObjs].sort((a, b) => a.zIndex - b.zIndex);
      editedPages.push(pageNumber);

      for (const obj of sorted) {
        checkAborted(ctx.signal);
        const { rx, ry, cx, cy, pdfAngleRad } = rotatedBoxOrigin(
          obj.x,
          obj.y,
          obj.width,
          obj.height,
          pageH,
          obj.rotation
        );

        switch (obj.type) {
          case "text": {
            const pair = await ensureFont(obj.fontFamily);
            const font = obj.bold ? pair.bold : pair.regular;
            const lines = obj.text.split(/\r?\n/);
            const lineH = obj.fontSize * 1.28;
            const cos = Math.cos(pdfAngleRad);
            const sin = Math.sin(pdfAngleRad);
            // Draw each line from top of rotated box downward
            for (let i = 0; i < lines.length; i++) {
              const localY = obj.height - obj.fontSize - i * lineH;
              const px = rx - localY * sin;
              const py = ry + localY * cos;
              page.drawText(lines[i] ?? "", {
                x: px,
                y: py,
                size: obj.fontSize,
                font,
                color: rgbColor(obj.color),
                opacity: obj.opacity,
                rotate: degrees(-obj.rotation),
              });
            }
            break;
          }

          case "image": {
            const imgBytes = decodeDataUrl(obj.dataUrl);
            const img = await embedAnyImageInPdf(pdfDoc, imgBytes, obj.alt || "image.png");
            page.drawImage(img, {
              x: rx,
              y: ry,
              width: Math.max(1, obj.width),
              height: Math.max(1, obj.height),
              opacity: obj.opacity,
              rotate: degrees(-obj.rotation),
            });
            break;
          }

          case "rect": {
            page.drawRectangle({
              x: rx,
              y: ry,
              width: Math.max(1, obj.width),
              height: Math.max(1, obj.height),
              borderColor: obj.strokeWidth > 0 ? rgbColor(obj.strokeColor) : undefined,
              borderWidth: obj.strokeWidth,
              color: obj.fillColor ? rgbColor(obj.fillColor) : undefined,
              opacity: obj.opacity,
              borderOpacity: obj.opacity,
              rotate: degrees(-obj.rotation),
            });
            break;
          }

          case "circle": {
            const xScale = Math.max(0.5, obj.width / 2);
            const yScale = Math.max(0.5, obj.height / 2);
            const cos = Math.cos(pdfAngleRad);
            const sin = Math.sin(pdfAngleRad);
            page.pushOperators(
              pushGraphicsState(),
              concatTransformationMatrix(cos, sin, -sin, cos, cx, cy)
            );
            page.drawEllipse({
              x: 0,
              y: 0,
              xScale,
              yScale,
              borderColor: obj.strokeWidth > 0 ? rgbColor(obj.strokeColor) : undefined,
              borderWidth: obj.strokeWidth,
              color: obj.fillColor ? rgbColor(obj.fillColor) : undefined,
              opacity: obj.opacity,
              borderOpacity: obj.opacity,
            });
            page.pushOperators(popGraphicsState());
            break;
          }

          case "line": {
            const p1 = rotatePointAround(obj.x, pageH - obj.y, cx, cy, pdfAngleRad);
            const p2 = rotatePointAround(
              obj.x + obj.width,
              pageH - (obj.y + obj.height),
              cx,
              cy,
              pdfAngleRad
            );
            page.drawLine({
              start: p1,
              end: p2,
              thickness: obj.strokeWidth,
              color: rgbColor(obj.strokeColor),
              opacity: obj.opacity,
            });
            break;
          }

          case "arrow": {
            const p1 = rotatePointAround(obj.x, pageH - obj.y, cx, cy, pdfAngleRad);
            const p2 = rotatePointAround(
              obj.x + obj.width,
              pageH - (obj.y + obj.height),
              cx,
              cy,
              pdfAngleRad
            );
            page.drawLine({
              start: p1,
              end: p2,
              thickness: obj.strokeWidth,
              color: rgbColor(obj.strokeColor),
              opacity: obj.opacity,
            });
            const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            const head = Math.max(6, obj.headSize);
            const left = {
              x: p2.x - head * Math.cos(ang - Math.PI / 6),
              y: p2.y - head * Math.sin(ang - Math.PI / 6),
            };
            const right = {
              x: p2.x - head * Math.cos(ang + Math.PI / 6),
              y: p2.y - head * Math.sin(ang + Math.PI / 6),
            };
            const { r, g, b } = hexToRgb01(obj.strokeColor);
            page.pushOperators(
              pushGraphicsState(),
              setFillingRgbColor(r, g, b),
              moveTo(p2.x, p2.y),
              lineTo(left.x, left.y),
              lineTo(right.x, right.y),
              closePath(),
              fill(),
              popGraphicsState()
            );
            break;
          }

          case "freehand": {
            const color = rgbColor(obj.strokeColor);
            for (let i = 1; i < obj.points.length; i++) {
              const prev = obj.points[i - 1]!;
              const curr = obj.points[i]!;
              page.drawLine({
                start: { x: prev.x, y: pageH - prev.y },
                end: { x: curr.x, y: pageH - curr.y },
                thickness: obj.strokeWidth,
                color,
                opacity: obj.opacity,
              });
            }
            break;
          }

          case "highlight": {
            page.drawRectangle({
              x: rx,
              y: ry,
              width: Math.max(1, obj.width),
              height: Math.max(1, obj.height),
              color: rgbColor(obj.color),
              opacity: obj.opacity,
              rotate: degrees(-obj.rotation),
            });
            break;
          }

          case "underline": {
            const p1 = rotatePointAround(obj.x, pageH - (obj.y + obj.height), cx, cy, pdfAngleRad);
            const p2 = rotatePointAround(
              obj.x + obj.width,
              pageH - (obj.y + obj.height),
              cx,
              cy,
              pdfAngleRad
            );
            page.drawLine({
              start: p1,
              end: p2,
              thickness: obj.strokeWidth,
              color: rgbColor(obj.color),
              opacity: obj.opacity,
            });
            break;
          }

          case "strikeout": {
            const midY = pageH - (obj.y + obj.height / 2);
            const p1 = rotatePointAround(obj.x, midY, cx, cy, pdfAngleRad);
            const p2 = rotatePointAround(obj.x + obj.width, midY, cx, cy, pdfAngleRad);
            page.drawLine({
              start: p1,
              end: p2,
              thickness: obj.strokeWidth,
              color: rgbColor(obj.color),
              opacity: obj.opacity,
            });
            break;
          }

          case "note": {
            const w = Math.max(22, obj.width || 24);
            const h = Math.max(22, obj.height || 24);
            const pdfY = pageH - obj.y - h;
            page.drawRectangle({
              x: obj.x,
              y: pdfY,
              width: w,
              height: h,
              color: rgbColor(obj.color),
              borderColor: rgb(0.55, 0.42, 0.05),
              borderWidth: 1,
              opacity: 0.92,
            });
            if (obj.text.trim()) {
              const pair = await ensureFont(opts.fontFamily);
              page.drawText(obj.text.trim().slice(0, 60), {
                x: obj.x + 3,
                y: pdfY + Math.max(4, h - 11),
                size: 7,
                font: pair.regular,
                color: rgb(0.15, 0.12, 0.05),
                maxWidth: Math.max(16, w - 6),
                lineHeight: 8.5,
              });
            }
            attachStickyNoteAnnot(
              pdfDoc,
              page,
              [obj.x, pdfY, obj.x + w, pdfY + h],
              obj.text,
              obj.author,
              obj.color
            );
            break;
          }

          case "stamp": {
            const label =
              obj.preset === "custom"
                ? obj.customLabel.trim() || "ĐÃ XEM"
                : STAMP_PRESET_LABELS[obj.preset].vi;
            const stampColor = rgbColor(obj.color);
            const sw = Math.max(60, obj.width);
            const sh = Math.max(26, obj.height);
            const sb = rotatedBoxOrigin(obj.x, obj.y, sw, sh, pageH, obj.rotation);
            page.drawRectangle({
              x: sb.rx,
              y: sb.ry,
              width: sw,
              height: sh,
              borderColor: stampColor,
              borderWidth: 2,
              opacity: obj.opacity,
              borderOpacity: obj.opacity,
              rotate: degrees(-obj.rotation),
            });
            const pair = await ensureFont(opts.fontFamily);
            const maxSize = Math.min(22, sh * 0.52);
            const textW = pair.bold.widthOfTextAtSize(label, maxSize);
            const fontSize = textW > sw - 14 ? (maxSize * (sw - 14)) / textW : maxSize;
            const finalW = pair.bold.widthOfTextAtSize(label, fontSize);
            const localX = (sw - finalW) / 2;
            const localY = (sh - fontSize * 0.72) / 2;
            const cos = Math.cos(sb.pdfAngleRad);
            const sin = Math.sin(sb.pdfAngleRad);
            page.drawText(label, {
              x: sb.rx + localX * cos - localY * sin,
              y: sb.ry + localX * sin + localY * cos,
              size: fontSize,
              font: pair.bold,
              color: stampColor,
              opacity: obj.opacity,
              rotate: degrees(-obj.rotation),
            });
            break;
          }
        }
        processedObjects += 1;
      }
    }

    ctx.progress({ percent: 85, message: "Đang xuất tệp PDF..." });
    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const outName = `edited_${sanitizeBaseName(file.name)}.pdf`;
    const ref = await ctx.files.put(outName, "application/pdf", outBytes);
    ctx.progress({ percent: 100, message: "Hoàn tất" });

    return {
      outputs: [ref],
      summary: {
        vi: `Đã xuất ${processedObjects} đối tượng trên ${editedPages.length} trang (${totalPages} trang tổng).`,
        en: `Exported ${processedObjects} object(s) across ${editedPages.length} edited page(s) (${totalPages} total).`,
      },
      metadata: {
        kind: "edit.editor",
        editedPages,
        totalPages,
        objectCount: processedObjects,
      },
    };
  },
});
