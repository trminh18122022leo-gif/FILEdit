import { degrees, PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { cardMakerOptionsSchema, cardMakerToolDescriptor, type CardMakerOptions } from "./card-maker.meta";
import { checkAborted, embedVietnameseFonts, hexToRgb01, MM_TO_PT } from "./shared";

export { cardMakerOptionsSchema, type CardMakerOptions } from "./card-maker.meta";

function parseCsvRows(csv: string): Array<Record<string, string>> {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0]!.split(",").map((h) => h.trim());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]!.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const rec: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      rec[headers[j]!] = cols[j] ?? "";
    }
    rows.push(rec);
  }
  return rows;
}

function applyTemplate(tpl: string, row: Record<string, string>): string {
  return tpl.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_m, key: string) => row[key.trim()] ?? "");
}

function drawCurvedText(
  page: ReturnType<PDFDocument["addPage"]>,
  text: string,
  font: PDFFont,
  size: number,
  cx: number,
  cy: number,
  radius: number,
  color: ReturnType<typeof rgb>
) {
  const chars = Array.from(text);
  if (chars.length === 0) return;
  const widths = chars.map((ch) => font.widthOfTextAtSize(ch, size) + 1.2);
  const totalW = widths.reduce((a, b) => a + b, 0);
  const totalAngle = totalW / radius;
  let angle = Math.PI / 2 + totalAngle / 2;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const cw = widths[i]!;
    const charAngle = cw / radius;
    const midAngle = angle - charAngle / 2;
    const x = cx + Math.cos(midAngle) * radius;
    const y = cy + Math.sin(midAngle) * radius;
    const rotDeg = ((midAngle - Math.PI / 2) * 180) / Math.PI;
    page.drawText(ch, {
      x,
      y,
      size,
      font,
      color,
      rotate: degrees(rotDeg),
    });
    angle -= charAngle;
  }
}

export const cardMakerPlugin = defineTool<CardMakerOptions>({
  ...cardMakerToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const opts = cardMakerOptionsSchema.parse(options);

    let csvRaw = opts.csvText;
    if (input[0]) {
      const bytes = await ctx.files.getBytes(input[0]);
      const check = validateFileInput(bytes, ["text/csv", "text/plain"], input[0].mime);
      if (!check.ok) throw new Error(`Tệp CSV không hợp lệ: ${check.error}`);
      csvRaw = new TextDecoder("utf-8").decode(bytes);
    }

    const rows = parseCsvRows(csvRaw);
    const recipients = rows.length > 0 ? rows : [{ name: "Quý khách", code: "FD-2026", role: "VIP" }];

    const pdfDoc = await PDFDocument.create();
    const { regular, bold } = await embedVietnameseFonts(pdfDoc);
    const trimW = 160 * MM_TO_PT;
    const trimH = 100 * MM_TO_PT;
    const bleed = opts.bleedMm * MM_TO_PT;
    const pageW = trimW + bleed * 2;
    const pageH = trimH + bleed * 2;
    const ac = hexToRgb01(opts.accentColor);
    const accent = rgb(ac.r, ac.g, ac.b);
    const ink = rgb(0.11, 0.098, 0.09);
    const cream = rgb(0.98, 0.976, 0.965);

    for (let i = 0; i < recipients.length; i++) {
      checkAborted(ctx.signal);
      const row = recipients[i]!;
      const page = pdfDoc.addPage([pageW, pageH]);

      // Full-bleed background
      page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: cream });
      // Trim frame accent border
      page.drawRectangle({
        x: bleed + 10,
        y: bleed + 10,
        width: trimW - 20,
        height: trimH - 20,
        borderColor: accent,
        borderWidth: opts.template === "voucher" ? 2.5 : 1.5,
      });

      if (opts.template === "voucher") {
        page.drawRectangle({ x: 0, y: pageH - bleed - 16, width: pageW, height: bleed + 16, color: accent });
      }

      if (opts.curvedText.trim()) {
        drawCurvedText(
          page,
          opts.curvedText.trim(),
          bold,
          12,
          pageW / 2,
          pageH / 2 - 125,
          205,
          accent
        );
      }

      const headline = applyTemplate(opts.headline, row);
      const hw = bold.widthOfTextAtSize(headline, 20);
      page.drawText(headline, {
        x: (pageW - hw) / 2,
        y: pageH / 2 + 6,
        size: 20,
        font: bold,
        color: ink,
      });

      const bodyLines = applyTemplate(opts.bodyText, row).split(/\r?\n/);
      let by = pageH / 2 - 26;
      for (const line of bodyLines) {
        const lw = regular.widthOfTextAtSize(line, 11);
        page.drawText(line, {
          x: (pageW - lw) / 2,
          y: by,
          size: 11,
          font: regular,
          color: rgb(0.34, 0.325, 0.306),
        });
        by -= 18;
      }

      if (opts.drawCutMarks && bleed > 0) {
        const mark = rgb(0.15, 0.15, 0.15);
        const tick = Math.min(bleed, 10);
        // 4 corner crop marks
        const corners = [
          [bleed, bleed],
          [pageW - bleed, bleed],
          [bleed, pageH - bleed],
          [pageW - bleed, pageH - bleed],
        ];
        for (const [cx, cy] of corners) {
          const dx = cx === bleed ? -tick : tick;
          const dy = cy === bleed ? -tick : tick;
          page.drawLine({ start: { x: cx!, y: cy! }, end: { x: cx! + dx, y: cy! }, thickness: 0.6, color: mark });
          page.drawLine({ start: { x: cx!, y: cy! }, end: { x: cx!, y: cy! + dy }, thickness: 0.6, color: mark });
        }
      }
      ctx.progress({ percent: Math.round(((i + 1) / recipients.length) * 95) });
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(
      `filedit-${opts.template}-${recipients.length}.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã tạo ${recipients.length} ${opts.template} (bleed ${opts.bleedMm} mm${opts.drawCutMarks ? ", có cut marks" : ""}).`,
        en: `Generated ${recipients.length} ${opts.template}(s) (${opts.bleedMm} mm bleed${opts.drawCutMarks ? ", cut marks" : ""}).`,
      },
      metadata: { recipientCount: recipients.length, pageCount: pdfDoc.getPageCount(), bleedMm: opts.bleedMm },
    };
  },
});
