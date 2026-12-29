import { z } from "zod";
import { defineTool } from "@filedit/plugin-sdk";
import { validateFileInput } from "@filedit/core";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { ACCEPTED_IMAGE_MIMES, decodeImageUniversal, encodeImageUniversal, toDataUrl } from "./shared/image-engine";

export const imgCompressOptionsSchema = z.object({
  format: z.enum(["jpeg", "png", "webp", "avif"]).default("webp").describe("Định dạng xuất"),
  quality: z.number().int().min(10).max(100).default(72).describe("Chất lượng (10–100)"),
});
export type ImgCompressOptions = z.infer<typeof imgCompressOptionsSchema>;

export const imgCompressToolDescriptor = {
  manifest: {
    id: "img.compress",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Nén ảnh hàng loạt", en: "Compress Images" },
    description: {
      vi: "Nén JPG/PNG/WEBP/AVIF cục bộ (libvips LGPL-3.0) kèm thanh trượt so sánh trước/sau 60fps.",
      en: "Batch compress JPG/PNG/WEBP/AVIF locally (dynamic libvips LGPL-3.0) with 60fps before/after slider.",
    },
    keywords: ["nen anh", "compress image", "webp", "avif", "jpg", "png"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgCompressOptionsSchema,
  defaultOptions: { format: "webp" as const, quality: 72 },
};

export const imgCompressPlugin = defineTool<ImgCompressOptions>({
  ...imgCompressToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgCompressOptionsSchema.parse(rawOptions);
    const outputs = [];
    let origTotal = 0;
    let outTotal = 0;
    let beforePngDataUrl: string | undefined;
    let afterPngDataUrl: string | undefined;

    for (let i = 0; i < input.length; i++) {
      checkAborted(ctx.signal);
      const f = input[i]!;
      const bytes = await ctx.files.getBytes(f);
      const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
      if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
      origTotal += bytes.byteLength;
      const rgba = await decodeImageUniversal(bytes, check.detectedMime);
      const enc = await encodeImageUniversal(rgba, opts.format, opts.quality);
      outTotal += enc.bytes.byteLength;
      if (i === 0) {
        beforePngDataUrl = toDataUrl(bytes, check.detectedMime);
        afterPngDataUrl = toDataUrl(enc.bytes, enc.mime);
      }
      outputs.push(await ctx.files.put(`${sanitizeBaseName(f.name)}.${enc.ext}`, enc.mime, enc.bytes));
    }

    const savedPercent = Number((((origTotal - outTotal) / Math.max(1, origTotal)) * 100).toFixed(1));
    return {
      outputs,
      summary: {
        vi: `Đã nén ${outputs.length} ảnh: ${(origTotal / 1024).toFixed(1)} KB → ${(outTotal / 1024).toFixed(1)} KB (${savedPercent}%).`,
        en: `Compressed ${outputs.length} image(s): ${(origTotal / 1024).toFixed(1)} KB → ${(outTotal / 1024).toFixed(1)} KB (${savedPercent}%).`,
      },
      metadata: { kind: "img.compress", originalBytes: origTotal, compressedBytes: outTotal, savedPercent, beforePngDataUrl, afterPngDataUrl },
    };
  },
});
