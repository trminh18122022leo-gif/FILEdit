import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  formsDetectOptionsSchema,
  formsDetectToolDescriptor,
  type FormsDetectOptions,
} from "./forms-detect.meta";
import {
  checkAborted,
  extractPageTextSpans,
  renderPdfPages,
  sanitizeBaseName,
  type RgbaImage,
} from "./shared";

export { formsDetectOptionsSchema, type FormsDetectOptions } from "./forms-detect.meta";

export interface DetectedField {
  name: string;
  label: string;
  type: "text" | "checkbox";
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

function isDark(img: RgbaImage, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return false;
  const off = (y * img.width + x) * 4;
  const r = img.data[off] ?? 255;
  const g = img.data[off + 1] ?? 255;
  const b = img.data[off + 2] ?? 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 170;
}

/**
 * Pure geometric line/box detector scanning rendered page pixels for hollow rectangular
 * text boxes and small square checkboxes (zero external native dependencies).
 */
function detectBoxesOnPage(
  img: RgbaImage,
  widthPt: number,
  heightPt: number,
  minFieldWidthPt: number
): Array<{ type: "text" | "checkbox"; x: number; y: number; width: number; height: number }> {
  const sx = img.width / widthPt;
  const sy = img.height / heightPt;
  const minRunPx = Math.max(10, Math.round(9 * sx));

  // Find horizontal dark segments >= 10px
  const segments: Array<{ y: number; x1: number; x2: number; len: number }> = [];
  for (let y = 2; y < img.height - 2; y++) {
    let runStart = -1;
    for (let x = 0; x <= img.width; x++) {
      const dark = x < img.width && isDark(img, x, y);
      if (dark && runStart === -1) {
        runStart = x;
      } else if (!dark && runStart !== -1) {
        const len = x - runStart;
        if (len >= minRunPx) {
          segments.push({ y, x1: runStart, x2: x - 1, len });
        }
        runStart = -1;
      }
    }
  }

  // Deduplicate adjacent Y rows belonging to same stroke
  const mergedTops: typeof segments = [];
  for (const s of segments) {
    const dup = mergedTops.find(
      (m) => Math.abs(m.y - s.y) <= 2 && Math.abs(m.x1 - s.x1) <= 4 && Math.abs(m.x2 - s.x2) <= 4
    );
    if (!dup) mergedTops.push(s);
  }

  const boxes: Array<{ type: "text" | "checkbox"; x: number; y: number; width: number; height: number }> = [];
  const usedBottoms = new Set<number>();

  for (let i = 0; i < mergedTops.length; i++) {
    const top = mergedTops[i]!;
    for (let j = i + 1; j < mergedTops.length; j++) {
      if (usedBottoms.has(j)) continue;
      const bot = mergedTops[j]!;
      const dy = bot.y - top.y;
      if (dy < Math.round(8 * sy) || dy > Math.round(45 * sy)) continue;
      if (Math.abs(top.x1 - bot.x1) > 4 || Math.abs(top.x2 - bot.x2) > 4) continue;

      // Verify vertical left and right borders
      let leftDark = 0;
      let rightDark = 0;
      let total = 0;
      for (let yy = top.y + 1; yy < bot.y; yy++) {
        total++;
        if (isDark(img, top.x1, yy) || isDark(img, top.x1 + 1, yy)) leftDark++;
        if (isDark(img, top.x2, yy) || isDark(img, top.x2 - 1, yy)) rightDark++;
      }
      if (total > 0 && leftDark / total >= 0.75 && rightDark / total >= 0.75) {
        const wPt = (top.x2 - top.x1) / sx;
        const hPt = dy / sy;
        const xPt = top.x1 / sx;
        const yPdfBottom = heightPt - bot.y / sy;

        if (wPt >= 8 && wPt <= 26 && hPt >= 8 && hPt <= 26 && Math.abs(wPt - hPt) <= 6) {
          boxes.push({ type: "checkbox", x: xPt, y: yPdfBottom, width: wPt, height: hPt });
          usedBottoms.add(j);
          break;
        } else if (wPt >= minFieldWidthPt && hPt >= 12 && hPt <= 42) {
          boxes.push({ type: "text", x: xPt, y: yPdfBottom, width: wPt, height: hPt });
          usedBottoms.add(j);
          break;
        }
      }
    }
  }

  return boxes;
}

export const formsDetectPlugin = defineTool<FormsDetectOptions>({
  manifest: formsDetectToolDescriptor.manifest,
  options: formsDetectOptionsSchema,
  defaultOptions: formsDetectToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = formsDetectOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF phẳng.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const rendered = await renderPdfPages(bytes, opts.dpi);
    const spans = await extractPageTextSpans(bytes);
    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const form = pdfDoc.getForm();

    const detected: DetectedField[] = [];
    let counter = 1;

    for (const pg of rendered) {
      checkAborted(ctx.signal);
      const pageSpans = spans.filter((s) => s.pageNumber === pg.pageNumber);
      const boxes = detectBoxesOnPage(pg.image, pg.widthPt, pg.heightPt, opts.minFieldWidthPt);
      const pdfPage = pdfDoc.getPage(pg.pageNumber - 1);

      for (const box of boxes) {
        const nearest = pageSpans
          .filter((s) => Math.abs(s.y - (box.y + 4)) <= 16)
          .sort((a, b) => {
            const distA = box.type === "checkbox" ? Math.abs(a.x - (box.x + box.width)) : Math.abs(box.x - (a.x + a.width));
            const distB = box.type === "checkbox" ? Math.abs(b.x - (box.x + box.width)) : Math.abs(box.x - (b.x + b.width));
            return distA - distB;
          })[0];

        const cleanLabel = nearest?.text.replace(/[:*]+$/, "").trim() || `field_${counter}`;
        const fieldName = `detected_${pg.pageNumber}_${counter}_${box.type}`;
        counter++;

        if (box.type === "checkbox") {
          const cb = form.createCheckBox(fieldName);
          cb.addToPage(pdfPage, { x: box.x, y: box.y, width: box.width, height: box.height });
        } else {
          const tf = form.createTextField(fieldName);
          tf.addToPage(pdfPage, { x: box.x, y: box.y, width: box.width, height: box.height });
        }

        detected.push({
          name: fieldName,
          label: cleanLabel,
          type: box.type,
          pageNumber: pg.pageNumber,
          x: Number(box.x.toFixed(1)),
          y: Number(box.y.toFixed(1)),
          width: Number(box.width.toFixed(1)),
          height: Number(box.height.toFixed(1)),
        });
      }
    }

    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`detected_form_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã nhận diện & tạo ${detected.length} trường AcroForm (${detected.filter((d) => d.type === "text").length} ô chữ, ${detected.filter((d) => d.type === "checkbox").length} checkbox).`,
        en: `Detected and created ${detected.length} AcroForm field(s) (${detected.filter((d) => d.type === "text").length} text, ${detected.filter((d) => d.type === "checkbox").length} checkbox).`,
      },
      metadata: {
        kind: "forms.detect",
        detectedCount: detected.length,
        textCount: detected.filter((d) => d.type === "text").length,
        checkboxCount: detected.filter((d) => d.type === "checkbox").length,
        fields: detected,
      },
    };
  },
});
