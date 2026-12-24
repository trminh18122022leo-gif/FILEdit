import { PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  splitHalfOptionsSchema,
  splitHalfToolDescriptor,
  type SplitHalfOptions,
} from "./split-half.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { splitHalfOptionsSchema, type SplitHalfOptions } from "./split-half.meta";

export const splitHalfPdfPlugin = defineTool<SplitHalfOptions>({
  ...splitHalfToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = splitHalfOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const out = await PDFDocument.create();
    const pages = src.getPages();
    const trimFrac = opts.gutterTrimPercent / 100;

    for (let i = 0; i < pages.length; i++) {
      checkAborted(ctx.signal);
      const sp = pages[i]!;
      const media = sp.getMediaBox();
      const [first, second] = await out.copyPages(src, [i, i]);

      if (opts.direction === "vertical") {
        const halfW = media.width / 2;
        const trimPt = halfW * trimFrac;
        const w = Math.max(10, halfW - trimPt);
        const leftBox = { x: media.x, y: media.y, w, h: media.height };
        const rightBox = { x: media.x + halfW + trimPt, y: media.y, w, h: media.height };
        const boxes = opts.readingOrder === "rtl" ? [rightBox, leftBox] : [leftBox, rightBox];

        first!.setCropBox(boxes[0]!.x, boxes[0]!.y, boxes[0]!.w, boxes[0]!.h);
        first!.setMediaBox(boxes[0]!.x, boxes[0]!.y, boxes[0]!.w, boxes[0]!.h);
        second!.setCropBox(boxes[1]!.x, boxes[1]!.y, boxes[1]!.w, boxes[1]!.h);
        second!.setMediaBox(boxes[1]!.x, boxes[1]!.y, boxes[1]!.w, boxes[1]!.h);
      } else {
        const halfH = media.height / 2;
        const trimPt = halfH * trimFrac;
        const h = Math.max(10, halfH - trimPt);
        const topBox = { x: media.x, y: media.y + halfH + trimPt, w: media.width, h };
        const bottomBox = { x: media.x, y: media.y, w: media.width, h };
        const boxes = opts.readingOrder === "rtl" ? [bottomBox, topBox] : [topBox, bottomBox];

        first!.setCropBox(boxes[0]!.x, boxes[0]!.y, boxes[0]!.w, boxes[0]!.h);
        first!.setMediaBox(boxes[0]!.x, boxes[0]!.y, boxes[0]!.w, boxes[0]!.h);
        second!.setCropBox(boxes[1]!.x, boxes[1]!.y, boxes[1]!.w, boxes[1]!.h);
        second!.setMediaBox(boxes[1]!.x, boxes[1]!.y, boxes[1]!.w, boxes[1]!.h);
      }

      out.addPage(first!);
      out.addPage(second!);
      ctx.progress({ percent: Math.round(((i + 1) / pages.length) * 95) });
    }

    const outBytes = await out.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}-split-half.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã cắt đôi ${pages.length} trang thành ${out.getPageCount()} trang đơn.`,
        en: `Split ${pages.length} spread(s) into ${out.getPageCount()} single pages.`,
      },
      metadata: { sourcePages: pages.length, pageCount: out.getPageCount() },
    };
  },
});
