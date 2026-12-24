import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { overlayOptionsSchema, overlayToolDescriptor, type OverlayOptions } from "./overlay.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { overlayOptionsSchema, type OverlayOptions } from "./overlay.meta";

export const overlayPdfPlugin = defineTool<OverlayOptions>({
  ...overlayToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    if (input.length < 2) {
      throw new Error("Vui lòng chọn 2 tệp PDF: [1] Tài liệu chính, [2] Giấy tiêu đề / nền.");
    }
    const opts = overlayOptionsSchema.parse(options);
    const [baseRef, overRef] = [input[0]!, input[1]!];
    const [baseBytes, overBytes] = await Promise.all([
      ctx.files.getBytes(baseRef),
      ctx.files.getBytes(overRef),
    ]);
    const c1 = validateFileInput(baseBytes, ["application/pdf"], baseRef.mime);
    const c2 = validateFileInput(overBytes, ["application/pdf"], overRef.mime);
    if (!c1.ok) throw new Error(`Tài liệu chính không hợp lệ: ${c1.error}`);
    if (!c2.ok) throw new Error(`Tệp nền/phủ không hợp lệ: ${c2.error}`);

    const baseDoc = await PDFDocument.load(baseBytes, { ignoreEncryption: false });
    const overDoc = await PDFDocument.load(overBytes, { ignoreEncryption: false });
    const out = await PDFDocument.create();

    const baseEmbedded = await out.embedPages(baseDoc.getPages());
    const overEmbedded = await out.embedPages(overDoc.getPages());

    for (let i = 0; i < baseEmbedded.length; i++) {
      checkAborted(ctx.signal);
      const bp = baseEmbedded[i]!;
      const opIdx = opts.repeatMode === "cycle" ? i % overEmbedded.length : 0;
      const op = overEmbedded[opIdx]!;
      const page = out.addPage([bp.width, bp.height]);

      const drawOver = () => {
        const w = opts.scaleToFit ? bp.width : op.width;
        const h = opts.scaleToFit ? bp.height : op.height;
        page.drawPage(op, {
          x: (bp.width - w) / 2,
          y: (bp.height - h) / 2,
          width: w,
          height: h,
          opacity: opts.opacity,
        });
      };

      if (opts.layer === "under") {
        drawOver();
        page.drawPage(bp, { x: 0, y: 0, width: bp.width, height: bp.height });
      } else {
        page.drawPage(bp, { x: 0, y: 0, width: bp.width, height: bp.height });
        drawOver();
      }
      ctx.progress({ percent: Math.round(((i + 1) / baseEmbedded.length) * 95) });
    }

    const outBytes = await out.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(baseRef.name)}-overlay.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã ghép lớp phủ (${opts.layer}) lên ${baseEmbedded.length} trang PDF.`,
        en: `Composited overlay (${opts.layer}) across ${baseEmbedded.length} page(s).`,
      },
      metadata: { layer: opts.layer, pageCount: baseEmbedded.length },
    };
  },
});
