import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { ACCEPTED_IMAGE_MIMES, decodeImageUniversal, resizeRgba } from "./shared/image-engine";

export const imgJpg2GifOptionsSchema = z.object({
  fps: z.number().min(1).max(20).default(2).describe("Tốc độ khung hình (FPS)"),
  maxWidth: z.number().int().min(120).max(1280).default(480).describe("Chiều rộng tối đa (px)"),
  repeat: z.number().int().min(-1).max(100).default(0).describe("Số lần lặp (0 = vô hạn)"),
});
export type ImgJpg2GifOptions = z.infer<typeof imgJpg2GifOptionsSchema>;

export const imgJpg2GifToolDescriptor = {
  manifest: {
    id: "img.jpg2gif",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Tạo ảnh GIF động từ nhiều ảnh", en: "Images to Animated GIF" },
    description: { vi: "Ghép 1–30 ảnh thành GIF89a động thật (`gifenc` MIT) tùy chỉnh tốc độ khung hình.", en: "Combine 1–30 images into an animated GIF89a with custom FPS." },
    keywords: ["jpg2gif", "gif", "tao anh dong", "animated gif"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 30, maxFreeBatch: 10 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf", "convertio"],
  },
  options: imgJpg2GifOptionsSchema,
  defaultOptions: { fps: 2, maxWidth: 480, repeat: 0 },
};

export const imgJpg2GifPlugin = defineTool<ImgJpg2GifOptions>({
  ...imgJpg2GifToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgJpg2GifOptionsSchema.parse(rawOptions);
    const delayMs = Math.max(50, Math.round(1000 / opts.fps));
    const gif = GIFEncoder();
    let baseW = 0;
    let baseH = 0;

    for (let i = 0; i < input.length; i++) {
      checkAborted(ctx.signal);
      const f = input[i]!;
      const bytes = await ctx.files.getBytes(f);
      const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
      if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
      let rgba = await decodeImageUniversal(bytes, check.detectedMime);
      if (i === 0) {
        if (rgba.width > opts.maxWidth) {
          const h = Math.round((rgba.height * opts.maxWidth) / rgba.width);
          rgba = resizeRgba(rgba, opts.maxWidth, h);
        }
        baseW = rgba.width;
        baseH = rgba.height;
      } else if (rgba.width !== baseW || rgba.height !== baseH) {
        rgba = resizeRgba(rgba, baseW, baseH);
      }

      const palette = quantize(rgba.data, 256);
      const index = applyPalette(rgba.data, palette);
      gif.writeFrame(index, baseW, baseH, { palette, delay: delayMs, repeat: opts.repeat });
    }

    gif.finish();
    const gifBytes = gif.bytes();
    const ref = await ctx.files.put(`${sanitizeBaseName(input[0]!.name)}_animated.gif`, "image/gif", gifBytes);
    return {
      outputs: [ref],
      summary: {
        vi: `Đã tạo ảnh GIF động (${input.length} khung hình, ${opts.fps} FPS, ${baseW}×${baseH}px).`,
        en: `Created animated GIF (${input.length} frame(s), ${opts.fps} FPS, ${baseW}×${baseH}px).`,
      },
      metadata: { kind: "img.jpg2gif", frames: input.length, fps: opts.fps, width: baseW, height: baseH },
    };
  },
});
