import { PDFDocument, rgb } from "pdf-lib";
import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  pdfMeasureOptionsSchema,
  pdfMeasureToolDescriptor,
  type PdfMeasureOptions,
} from "./measure.meta";
import { checkAborted, embedVietnameseFontFamily, sanitizeBaseName } from "./shared";

export { pdfMeasureOptionsSchema, type PdfMeasureOptions } from "./measure.meta";

const PT_TO_UNIT: Record<PdfMeasureOptions["unit"], number> = {
  mm: 25.4 / 72,
  cm: 2.54 / 72,
  m: 0.0254 / 72,
  in: 1 / 72,
  ft: 1 / 864,
};

export const pdfMeasurePlugin = defineTool<PdfMeasureOptions>({
  manifest: pdfMeasureToolDescriptor.manifest,
  options: pdfMeasureOptionsSchema,
  defaultOptions: pdfMeasureToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = pdfMeasureOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const pts = z.array(z.object({ x: z.number(), y: z.number() })).min(2).parse(JSON.parse(opts.pointsJson));
    const unitFactor = PT_TO_UNIT[opts.unit] * opts.scaleRatio;

    let valuePt = 0;
    let displayValue = 0;
    let displayUnit: string = opts.unit;

    if (opts.mode === "distance") {
      for (let i = 1; i < pts.length; i++) {
        valuePt += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
      }
      displayValue = valuePt * unitFactor;
    } else if (opts.mode === "perimeter") {
      for (let i = 0; i < pts.length; i++) {
        const next = pts[(i + 1) % pts.length]!;
        valuePt += Math.hypot(next.x - pts[i]!.x, next.y - pts[i]!.y);
      }
      displayValue = valuePt * unitFactor;
    } else {
      let sum = 0;
      for (let i = 0; i < pts.length; i++) {
        const next = pts[(i + 1) % pts.length]!;
        sum += pts[i]!.x * next.y - next.x * pts[i]!.y;
      }
      valuePt = Math.abs(sum) / 2;
      displayValue = valuePt * unitFactor * unitFactor;
      displayUnit = `${opts.unit}²`;
    }

    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const page = pdfDoc.getPage(Math.min(Math.max(0, opts.pageNumber - 1), pdfDoc.getPageCount() - 1));
    const { width: pageW, height: pageH } = page.getSize();

    if (opts.showGrid) {
      for (let x = opts.gridSpacingPt; x < pageW; x += opts.gridSpacingPt) {
        page.drawLine({ start: { x, y: 0 }, end: { x, y: pageH }, thickness: 0.35, color: rgb(0.75, 0.8, 0.88), opacity: 0.5 });
      }
      for (let y = opts.gridSpacingPt; y < pageH; y += opts.gridSpacingPt) {
        page.drawLine({ start: { x: 0, y }, end: { x: pageW, y }, thickness: 0.35, color: rgb(0.75, 0.8, 0.88), opacity: 0.5 });
      }
    }

    const accent = rgb(0.85, 0.47, 0.34);
    const closed = opts.mode !== "distance" && pts.length >= 3;
    const count = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < count; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      page.drawLine({
        start: { x: a.x, y: pageH - a.y },
        end: { x: b.x, y: pageH - b.y },
        thickness: 2,
        color: accent,
      });
    }
    for (const pt of pts) {
      page.drawCircle({ x: pt.x, y: pageH - pt.y, size: 3.5, color: accent });
    }

    const { bold } = await embedVietnameseFontFamily(pdfDoc, "be-vietnam-pro", { subset: true });
    const label = `${opts.mode === "distance" ? "Khoảng cách" : opts.mode === "perimeter" ? "Chu vi" : "Diện tích"}: ${displayValue.toFixed(2)} ${displayUnit} (1:${opts.scaleRatio})`;
    page.drawText(label, {
      x: Math.min(pageW - 220, Math.max(16, pts[0]!.x)),
      y: Math.max(20, pageH - pts[0]!.y + 12),
      size: 11,
      font: bold,
      color: accent,
    });

    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`measured_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: { vi: label, en: `${opts.mode}: ${displayValue.toFixed(2)} ${displayUnit}` },
      metadata: {
        kind: "pdf.measure",
        mode: opts.mode,
        valuePt: Number(valuePt.toFixed(3)),
        value: Number(displayValue.toFixed(3)),
        unit: displayUnit,
        scaleRatio: opts.scaleRatio,
      },
    };
  },
});
