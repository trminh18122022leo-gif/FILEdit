import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import {
  ACCEPTED_IMAGE_MIMES,
  compositeSvgOnRgba,
  decodeImageUniversal,
  encodeImageUniversal,
  escSvg,
} from "./shared/image-engine";

export const imgWatermarkOptionsSchema = z.object({
  text: z.string().default("© FILEdit").describe("Nội dung đóng dấu"),
  color: z.string().default("#D97757").describe("Màu chữ"),
  opacity: z.number().min(0.1).max(1).default(0.45).describe("Độ mờ"),
  angle: z.number().min(-90).max(90).default(-25).describe("Góc xoay"),
  fontSize: z.number().min(10).max(180).default(40).describe("Cỡ chữ"),
});
export type ImgWatermarkOptions = z.infer<typeof imgWatermarkOptionsSchema>;

export const imgWatermarkToolDescriptor = {
  manifest: {
    id: "img.watermark",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Đóng dấu bản quyền ảnh", en: "Watermark Image" },
    description: { vi: "Chèn watermark chữ tiếng Việt có tùy chỉnh màu, góc xoay, độ mờ.", en: "Overlay customizable text watermark onto images." },
    keywords: ["watermark image", "dong dau anh", "ban quyen anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgWatermarkOptionsSchema,
  defaultOptions: { text: "© FILEdit", color: "#D97757", opacity: 0.45, angle: -25, fontSize: 40 },
};

export const imgWatermarkPlugin = defineTool<ImgWatermarkOptions>({
  ...imgWatermarkToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgWatermarkOptionsSchema.parse(rawOptions);
    const outputs = [];
    for (const f of input) {
      checkAborted(ctx.signal);
      const bytes = await ctx.files.getBytes(f);
      const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
      if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
      const rgba = await decodeImageUniversal(bytes, check.detectedMime);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${rgba.width}" height="${rgba.height}">
        <text x="${rgba.width / 2}" y="${rgba.height / 2}" text-anchor="middle" dominant-baseline="middle"
          font-family="Segoe UI, Arial, sans-serif" font-size="${opts.fontSize}" font-weight="700"
          fill="${escSvg(opts.color)}" fill-opacity="${opts.opacity}"
          transform="rotate(${opts.angle} ${rgba.width / 2} ${rgba.height / 2})">${escSvg(opts.text)}</text>
      </svg>`;
      const out = await compositeSvgOnRgba(rgba, svg);
      const enc = await encodeImageUniversal(out, "png", 92);
      outputs.push(await ctx.files.put(`wm_${sanitizeBaseName(f.name)}.png`, enc.mime, enc.bytes));
    }
    return {
      outputs,
      summary: { vi: `Đã đóng dấu ${outputs.length} ảnh.`, en: `Watermarked ${outputs.length} image(s).` },
      metadata: { kind: "img.watermark", count: outputs.length },
    };
  },
});
