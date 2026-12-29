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

export const imgPhotoEditorOptionsSchema = z.object({
  filter: z.enum(["none", "grayscale", "sepia", "warm", "cool", "vintage"]).default("warm").describe("Bộ lọc màu"),
  brightness: z.number().min(0.4).max(2).default(1).describe("Độ sáng"),
  contrast: z.number().min(0.4).max(2).default(1).describe("Độ tương phản"),
  borderPx: z.number().int().min(0).max(60).default(0).describe("Độ dày khung viền (px)"),
  borderColor: z.string().default("#FAF9F6").describe("Màu khung viền"),
  caption: z.string().default("").describe("Chữ thêm lên ảnh"),
  sticker: z.enum(["none", "star", "heart", "check"]).default("none").describe("Sticker vector"),
});
export type ImgPhotoEditorOptions = z.infer<typeof imgPhotoEditorOptionsSchema>;

export const imgPhotoEditorToolDescriptor = {
  manifest: {
    id: "img.photo-editor",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Chỉnh sửa ảnh (lọc màu / khung / sticker)", en: "Photo Editor" },
    description: { vi: "Chỉnh sáng, tương phản, bộ lọc màu, khung viền, chữ và sticker cục bộ.", en: "Adjust brightness, contrast, filters, borders, text, and stickers locally." },
    keywords: ["photo editor", "chinh anh", "bo loc mau", "sticker", "khung anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 1 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgPhotoEditorOptionsSchema,
  defaultOptions: { filter: "warm" as const, brightness: 1, contrast: 1, borderPx: 0, borderColor: "#FAF9F6", caption: "", sticker: "none" as const },
};

export const imgPhotoEditorPlugin = defineTool<ImgPhotoEditorOptions>({
  ...imgPhotoEditorToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgPhotoEditorOptionsSchema.parse(rawOptions);
    const f = input[0]!;
    const bytes = await ctx.files.getBytes(f);
    const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
    if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
    checkAborted(ctx.signal);

    let rgba = await decodeImageUniversal(bytes, check.detectedMime);
    const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

    for (let i = 0; i < rgba.data.length; i += 4) {
      let r = ((rgba.data[i]! - 128) * opts.contrast + 128) * opts.brightness;
      let g = ((rgba.data[i + 1]! - 128) * opts.contrast + 128) * opts.brightness;
      let b = ((rgba.data[i + 2]! - 128) * opts.contrast + 128) * opts.brightness;
      if (opts.filter === "grayscale") {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        r = g = b = y;
      } else if (opts.filter === "sepia" || opts.filter === "vintage") {
        const nr = r * 0.393 + g * 0.769 + b * 0.189;
        const ng = r * 0.349 + g * 0.686 + b * 0.168;
        const nb = r * 0.272 + g * 0.534 + b * 0.131;
        r = nr;
        g = ng;
        b = opts.filter === "vintage" ? nb * 0.9 + 15 : nb;
      } else if (opts.filter === "warm") {
        r += 16;
        g += 6;
        b -= 12;
      } else if (opts.filter === "cool") {
        r -= 12;
        b += 18;
      }
      rgba.data[i] = clamp(r);
      rgba.data[i + 1] = clamp(g);
      rgba.data[i + 2] = clamp(b);
    }

    const overlayParts: string[] = [];
    if (opts.borderPx > 0) {
      overlayParts.push(`<rect x="${opts.borderPx / 2}" y="${opts.borderPx / 2}" width="${rgba.width - opts.borderPx}" height="${rgba.height - opts.borderPx}" fill="none" stroke="${escSvg(opts.borderColor)}" stroke-width="${opts.borderPx}"/>`);
    }
    if (opts.caption.trim()) {
      overlayParts.push(`<text x="${rgba.width / 2}" y="${rgba.height - 28}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="700" fill="#FFFFFF" stroke="#1C1917" stroke-width="2" paint-order="stroke">${escSvg(opts.caption)}</text>`);
    }
    if (opts.sticker === "star") {
      overlayParts.push(`<text x="${rgba.width - 56}" y="62" font-size="44" fill="#F59E0B">★</text>`);
    } else if (opts.sticker === "heart") {
      overlayParts.push(`<text x="${rgba.width - 56}" y="62" font-size="44" fill="#E11D48">♥</text>`);
    } else if (opts.sticker === "check") {
      overlayParts.push(`<text x="${rgba.width - 56}" y="62" font-size="44" fill="#15803D">✔</text>`);
    }
    if (overlayParts.length > 0) {
      rgba = await compositeSvgOnRgba(
        rgba,
        `<svg xmlns="http://www.w3.org/2000/svg" width="${rgba.width}" height="${rgba.height}">${overlayParts.join("")}</svg>`
      );
    }

    const enc = await encodeImageUniversal(rgba, "png", 92);
    const ref = await ctx.files.put(`edited_${sanitizeBaseName(f.name)}.png`, enc.mime, enc.bytes);
    return {
      outputs: [ref],
      summary: { vi: `Đã chỉnh sửa ảnh (filter: ${opts.filter}).`, en: `Edited photo (filter: ${opts.filter}).` },
      metadata: { kind: "img.photo-editor", filter: opts.filter, width: rgba.width, height: rgba.height },
    };
  },
});
