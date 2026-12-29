import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { ACCEPTED_IMAGE_MIMES, cropRgba, decodeImageUniversal, encodeImageUniversal } from "./shared/image-engine";

export const imgCropOptionsSchema = z.object({
  aspect: z.enum(["custom", "1:1", "4:3", "16:9", "3:4"]).default("1:1").describe("Tỷ lệ cắt"),
  x: z.number().min(0).default(0).describe("Tọa độ X (custom)"),
  y: z.number().min(0).default(0).describe("Tọa độ Y (custom)"),
  width: z.number().min(1).default(300).describe("Chiều rộng (custom)"),
  height: z.number().min(1).default(300).describe("Chiều cao (custom)"),
});
export type ImgCropOptions = z.infer<typeof imgCropOptionsSchema>;

export const imgCropToolDescriptor = {
  manifest: {
    id: "img.crop",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Cắt ảnh", en: "Crop Image" },
    description: { vi: "Cắt ảnh theo tọa độ tùy chỉnh hoặc tỷ lệ chuẩn 1:1, 4:3, 16:9, 3:4.", en: "Crop images by custom coordinates or aspect presets." },
    keywords: ["crop image", "cat anh", "ti le"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 1 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgCropOptionsSchema,
  defaultOptions: { aspect: "1:1" as const, x: 0, y: 0, width: 300, height: 300 },
};

export const imgCropPlugin = defineTool<ImgCropOptions>({
  ...imgCropToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgCropOptionsSchema.parse(rawOptions);
    const f = input[0]!;
    const bytes = await ctx.files.getBytes(f);
    const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
    if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
    checkAborted(ctx.signal);

    const rgba = await decodeImageUniversal(bytes, check.detectedMime);
    let cx = opts.x;
    let cy = opts.y;
    let cw = opts.width;
    let ch = opts.height;
    if (opts.aspect !== "custom") {
      const [rw, rh] = opts.aspect.split(":").map(Number);
      const targetRatio = rw! / rh!;
      if (rgba.width / rgba.height > targetRatio) {
        ch = rgba.height;
        cw = Math.round(ch * targetRatio);
      } else {
        cw = rgba.width;
        ch = Math.round(cw / targetRatio);
      }
      cx = Math.round((rgba.width - cw) / 2);
      cy = Math.round((rgba.height - ch) / 2);
    }
    const cropped = cropRgba(rgba, cx, cy, cw, ch);
    const enc = await encodeImageUniversal(cropped, "png", 92);
    const ref = await ctx.files.put(`cropped_${sanitizeBaseName(f.name)}.png`, enc.mime, enc.bytes);
    return {
      outputs: [ref],
      summary: { vi: `Đã cắt ảnh thành ${cropped.width}×${cropped.height}px.`, en: `Cropped image to ${cropped.width}×${cropped.height}px.` },
      metadata: { kind: "img.crop", width: cropped.width, height: cropped.height },
    };
  },
});
