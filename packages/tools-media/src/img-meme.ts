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

export const imgMemeOptionsSchema = z.object({
  topText: z.string().default("KHI BẠN DÙNG FILEDIT").describe("Chữ phía trên"),
  bottomText: z.string().default("100% RIÊNG TƯ & OFFLINE").describe("Chữ phía dưới"),
  fontSize: z.number().min(16).max(160).default(44).describe("Cỡ chữ"),
});
export type ImgMemeOptions = z.infer<typeof imgMemeOptionsSchema>;

export const imgMemeToolDescriptor = {
  manifest: {
    id: "img.meme",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Tạo ảnh Meme tiếng Việt", en: "Meme Generator" },
    description: { vi: "Chèn chú thích trên/dưới viền đen sắc nét hỗ trợ tiếng Việt.", en: "Add bold outlined top/bottom meme captions with Vietnamese support." },
    keywords: ["meme", "tao meme", "chu tren anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 1 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgMemeOptionsSchema,
  defaultOptions: { topText: "KHI BẠN DÙNG FILEDIT", bottomText: "100% RIÊNG TƯ & OFFLINE", fontSize: 44 },
};

export const imgMemePlugin = defineTool<ImgMemeOptions>({
  ...imgMemeToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgMemeOptionsSchema.parse(rawOptions);
    const f = input[0]!;
    const bytes = await ctx.files.getBytes(f);
    const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
    if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
    checkAborted(ctx.signal);

    const rgba = await decodeImageUniversal(bytes, check.detectedMime);
    const fs = Math.min(opts.fontSize, Math.max(18, Math.round(rgba.width / 14)));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${rgba.width}" height="${rgba.height}">
      ${opts.topText ? `<text x="${rgba.width / 2}" y="${fs + 20}" text-anchor="middle" font-family="Impact, Segoe UI, Arial, sans-serif" font-size="${fs}" font-weight="900" fill="#FFFFFF" stroke="#000000" stroke-width="4" paint-order="stroke">${escSvg(opts.topText)}</text>` : ""}
      ${opts.bottomText ? `<text x="${rgba.width / 2}" y="${rgba.height - 22}" text-anchor="middle" font-family="Impact, Segoe UI, Arial, sans-serif" font-size="${fs}" font-weight="900" fill="#FFFFFF" stroke="#000000" stroke-width="4" paint-order="stroke">${escSvg(opts.bottomText)}</text>` : ""}
    </svg>`;
    const out = await compositeSvgOnRgba(rgba, svg);
    const enc = await encodeImageUniversal(out, "png", 92);
    const ref = await ctx.files.put(`meme_${sanitizeBaseName(f.name)}.png`, enc.mime, enc.bytes);
    return {
      outputs: [ref],
      summary: { vi: "Đã tạo ảnh meme tiếng Việt.", en: "Generated meme image." },
      metadata: { kind: "img.meme", width: out.width, height: out.height },
    };
  },
});
