import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { ACCEPTED_IMAGE_MIMES, decodeImageUniversal, encodeImageUniversal, rotateRgba90 } from "./shared/image-engine";

export const imgSmartRotateOptionsSchema = z.object({
  angle: z.enum(["90", "180", "270"]).default("90").describe("Góc xoay"),
  orientationFilter: z
    .enum(["all", "landscape-only", "portrait-only"])
    .default("landscape-only")
    .describe("Bộ lọc: Tất cả / Chỉ xoay ảnh ngang / Chỉ xoay ảnh dọc"),
});
export type ImgSmartRotateOptions = z.infer<typeof imgSmartRotateOptionsSchema>;

export const imgSmartRotateToolDescriptor = {
  manifest: {
    id: "img.smart-rotate",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Xoay ảnh thông minh (ngang / dọc)", en: "Smart Rotate Images" },
    description: {
      vi: "Xoay ảnh hàng loạt với tùy chọn chỉ xoay ảnh ngang HOẶC chỉ xoay ảnh dọc.",
      en: "Rotate images selectively — all, landscape-only, or portrait-only.",
    },
    keywords: ["xoay anh", "smart rotate", "landscape only", "portrait only"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgSmartRotateOptionsSchema,
  defaultOptions: { angle: "90" as const, orientationFilter: "landscape-only" as const },
};

export const imgSmartRotatePlugin = defineTool<ImgSmartRotateOptions>({
  ...imgSmartRotateToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgSmartRotateOptionsSchema.parse(rawOptions);
    const deg = Number(opts.angle) as 90 | 180 | 270;
    const outputs = [];
    let rotatedCount = 0;
    let skippedCount = 0;

    for (const f of input) {
      checkAborted(ctx.signal);
      const bytes = await ctx.files.getBytes(f);
      const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
      if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
      const rgba = await decodeImageUniversal(bytes, check.detectedMime);
      const isLandscape = rgba.width > rgba.height;
      const isPortrait = rgba.height > rgba.width;
      const shouldRotate =
        opts.orientationFilter === "all" ||
        (opts.orientationFilter === "landscape-only" && isLandscape) ||
        (opts.orientationFilter === "portrait-only" && isPortrait);

      const finalImg = shouldRotate ? rotateRgba90(rgba, deg) : rgba;
      if (shouldRotate) rotatedCount++;
      else skippedCount++;

      const enc = await encodeImageUniversal(finalImg, "png", 92);
      outputs.push(await ctx.files.put(`rot_${sanitizeBaseName(f.name)}.png`, enc.mime, enc.bytes));
    }

    return {
      outputs,
      summary: {
        vi: `Đã xoay ${rotatedCount} ảnh, giữ nguyên ${skippedCount} ảnh (${opts.orientationFilter}).`,
        en: `Rotated ${rotatedCount} image(s), skipped ${skippedCount} (${opts.orientationFilter}).`,
      },
      metadata: { kind: "img.smart-rotate", rotatedCount, skippedCount, angle: deg, orientationFilter: opts.orientationFilter },
    };
  },
});
