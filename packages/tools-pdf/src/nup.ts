import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool, type FileRef } from "@filedit/plugin-sdk";
import { nupOptionsSchema, nupToolDescriptor, type NupOptions } from "./nup.meta";
import { checkAborted, MM_TO_PT, PAPER_SIZES_PT, sanitizeBaseName } from "./shared";

export { nupOptionsSchema, type NupOptions } from "./nup.meta";

function gridFor(n: number, isLandscape: boolean): { cols: number; rows: number } {
  if (n === 2) return isLandscape ? { cols: 2, rows: 1 } : { cols: 1, rows: 2 };
  if (n === 4) return { cols: 2, rows: 2 };
  if (n === 9) return { cols: 3, rows: 3 };
  return { cols: 4, rows: 4 };
}

async function imposeNup(
  srcDoc: PDFDocument,
  n: number,
  paperSize: string,
  orientation: "auto" | "portrait" | "landscape",
  marginMm: number,
  drawBorder: boolean
): Promise<Uint8Array> {
  const base = PAPER_SIZES_PT[paperSize]!;
  const isLandscape =
    orientation === "landscape" || (orientation === "auto" && n === 2);
  const sheetW = isLandscape ? Math.max(base.width, base.height) : Math.min(base.width, base.height);
  const sheetH = isLandscape ? Math.min(base.width, base.height) : Math.max(base.width, base.height);
  const { cols, rows } = gridFor(n, isLandscape);
  const margin = marginMm * MM_TO_PT;
  const gap = marginMm > 0 ? Math.min(8, margin * 0.6) : 0;
  const cellW = (sheetW - margin * 2 - gap * (cols - 1)) / cols;
  const cellH = (sheetH - margin * 2 - gap * (rows - 1)) / rows;

  const out = await PDFDocument.create();
  const pages = srcDoc.getPages();
  const embeddedPages = await out.embedPages(pages);

  for (let i = 0; i < embeddedPages.length; i += n) {
    const sheet = out.addPage([sheetW, sheetH]);
    for (let slot = 0; slot < n && i + slot < embeddedPages.length; slot++) {
      const ep = embeddedPages[i + slot]!;
      const col = slot % cols;
      const row = Math.floor(slot / cols);
      const cellX = margin + col * (cellW + gap);
      const cellY = sheetH - margin - (row + 1) * cellH - row * gap;

      const scale = Math.min(cellW / ep.width, cellH / ep.height);
      const dw = ep.width * scale;
      const dh = ep.height * scale;
      sheet.drawPage(ep, {
        x: cellX + (cellW - dw) / 2,
        y: cellY + (cellH - dh) / 2,
        width: dw,
        height: dh,
      });

      if (drawBorder) {
        sheet.drawRectangle({
          x: cellX,
          y: cellY,
          width: cellW,
          height: cellH,
          borderColor: rgb(0.75, 0.73, 0.7),
          borderWidth: 0.5,
        });
      }
    }
  }

  return out.save();
}

export const nupPdfPlugin = defineTool<NupOptions>({
  ...nupToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    if (input.length === 0) throw new Error("Vui lòng chọn ít nhất 1 tệp PDF.");
    const opts = nupOptionsSchema.parse(options);
    const n = Number.parseInt(opts.pagesPerSheet, 10);

    const docs: PDFDocument[] = [];
    for (let i = 0; i < input.length; i++) {
      checkAborted(ctx.signal);
      const ref = input[i]!;
      const bytes = await ctx.files.getBytes(ref);
      const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
      if (!check.ok) throw new Error(`Tệp thứ ${i + 1} không hợp lệ: ${check.error}`);
      docs.push(await PDFDocument.load(bytes, { ignoreEncryption: false }));
    }

    const outputs: FileRef[] = [];
    if (opts.combineFilesFirst || docs.length === 1) {
      const combined = await PDFDocument.create();
      for (const d of docs) {
        const copied = await combined.copyPages(d, d.getPageIndices());
        for (const p of copied) combined.addPage(p);
      }
      const outBytes = await imposeNup(
        combined,
        n,
        opts.paperSize,
        opts.orientation,
        opts.marginMm,
        opts.drawBorder
      );
      const name =
        docs.length === 1
          ? `${sanitizeBaseName(input[0]!.name)}-${n}up.pdf`
          : `combined-${n}up.pdf`;
      outputs.push(await ctx.files.put(name, "application/pdf", outBytes));
    } else {
      for (let i = 0; i < docs.length; i++) {
        checkAborted(ctx.signal);
        const outBytes = await imposeNup(
          docs[i]!,
          n,
          opts.paperSize,
          opts.orientation,
          opts.marginMm,
          opts.drawBorder
        );
        outputs.push(
          await ctx.files.put(
            `${sanitizeBaseName(input[i]!.name)}-${n}up.pdf`,
            "application/pdf",
            outBytes
          )
        );
        ctx.progress({ percent: Math.round(((i + 1) / docs.length) * 95) });
      }
    }

    ctx.progress({ percent: 100 });
    return {
      outputs,
      summary: {
        vi: `Đã dàn ${n} trang/mặt ra ${outputs.length} tệp PDF (${opts.paperSize}).`,
        en: `Imposed ${n} pages/sheet into ${outputs.length} PDF file(s) (${opts.paperSize}).`,
      },
      metadata: { pagesPerSheet: n, combineFilesFirst: opts.combineFilesFirst, outputCount: outputs.length },
    };
  },
});
