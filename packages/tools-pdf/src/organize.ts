import { degrees, PDFDocument } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { organizeOptionsSchema, organizeToolDescriptor, type OrganizeOptions } from "./organize.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { organizeOptionsSchema, type OrganizeOptions } from "./organize.meta";

export const organizePdfPlugin = defineTool<OrganizeOptions>({
  ...organizeToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF.");
    const opts = organizeOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const total = src.getPageCount();

    const specItems: Array<{ index: number; rotate: number }> = [];
    if (!opts.pageSpec.trim()) {
      for (let i = 0; i < total; i++) specItems.push({ index: i, rotate: 0 });
    } else {
      for (const token of opts.pageSpec.split(",")) {
        const clean = token.trim();
        if (!clean) continue;
        const m = clean.match(/^(\d+)(?::(-?\d+))?$/);
        if (!m) {
          throw new Error(`Định dạng trang không hợp lệ: "${clean}". Hãy dùng ví dụ: 3, 1:90, 2.`);
        }
        const p = Number.parseInt(m[1]!, 10);
        const rot = m[2] ? Number.parseInt(m[2], 10) : 0;
        if (p < 1 || p > total) {
          throw new Error(`Số trang ${p} vượt giới hạn tài liệu (1–${total}).`);
        }
        specItems.push({ index: p - 1, rotate: rot });
      }
    }

    if (specItems.length === 0) throw new Error("Danh sách trang trống.");

    const out = await PDFDocument.create();
    for (let i = 0; i < specItems.length; i++) {
      checkAborted(ctx.signal);
      const item = specItems[i]!;
      const [copied] = await out.copyPages(src, [item.index]);
      const added = out.addPage(copied!);
      if (item.rotate !== 0) {
        const cur = added.getRotation().angle;
        added.setRotation(degrees(((cur + item.rotate) % 360 + 360) % 360));
      }
      ctx.progress({ percent: Math.round(((i + 1) / specItems.length) * 95) });
    }

    const outBytes = await out.save();
    const outRef = await ctx.files.put(`${sanitizeBaseName(ref.name)}-organized.pdf`, "application/pdf", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã sắp xếp lại thành ${out.getPageCount()} trang PDF.`,
        en: `Reorganized into ${out.getPageCount()} PDF page(s).`,
      },
      metadata: { pageCount: out.getPageCount() },
    };
  },
});
