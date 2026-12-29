import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { ACCEPTED_IMAGE_MIMES, decodeImageUniversal, encodeImageUniversal, resizeRgba } from "./shared/image-engine";

export const imgResizeOptionsSchema = z.object({
  mode: z.enum(["px", "percent"]).default("px").describe("Đổi theo pixel hay phần trăm"),
  width: z.number().min(1).max(10000).default(800).describe("Chiều rộng (px hoặc %)"),
  height: z.number().min(0).max(10000).default(0).describe("Chiều cao (0 = giữ tỷ lệ)"),
  format: z.enum(["png", "jpeg", "webp"]).default("png").describe("Định dạng xuất"),
});
export type ImgResizeOptions = z.infer<typeof imgResizeOptionsSchema>;

export const imgResizeToolDescriptor = {
  manifest: {
    id: "img.resize",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Đổi kích thước ảnh", en: "Resize Images" },
    description: { vi: "Đổi kích thước ảnh theo px hoặc %, tự giữ tỷ lệ khung hình.", en: "Resize images by pixels or percent while preserving aspect ratio." },
    keywords: ["resize image", "doi kich thuoc anh", "thu nho anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgResizeOptionsSchema,
  defaultOptions: { mode: "px" as const, width: 800, height: 0, format: "png" as const },
};

export const imgResizePlugin = defineTool<ImgResizeOptions>({
  ...imgResizeToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgResizeOptionsSchema.parse(rawOptions);
    const outputs = [];
    let lastW = 0;
    let lastH = 0;
    for (const f of input) {
      checkAborted(ctx.signal);
      const bytes = await ctx.files.getBytes(f);
      const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
      if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
      const rgba = await decodeImageUniversal(bytes, check.detectedMime);
      const dstW = opts.mode === "percent" ? Math.round((rgba.width * opts.width) / 100) : Math.round(opts.width);
      const dstH =
        opts.mode === "percent"
          ? Math.round((rgba.height * (opts.height > 0 ? opts.height : opts.width)) / 100)
          : opts.height > 0
            ? Math.round(opts.height)
            : Math.round((rgba.height * dstW) / Math.max(1, rgba.width));
      const resized = resizeRgba(rgba, dstW, dstH);
      lastW = resized.width;
      lastH = resized.height;
      const enc = await encodeImageUniversal(resized, opts.format, 88);
      outputs.push(await ctx.files.put(`${sanitizeBaseName(f.name)}_${lastW}x${lastH}.${enc.ext}`, enc.mime, enc.bytes));
    }
    return {
      outputs,
      summary: { vi: `Đã đổi kích thước ${outputs.length} ảnh (${lastW}×${lastH}px).`, en: `Resized ${outputs.length} image(s) (${lastW}×${lastH}px).` },
      metadata: { kind: "img.resize", width: lastW, height: lastH },
    };
  },
});
