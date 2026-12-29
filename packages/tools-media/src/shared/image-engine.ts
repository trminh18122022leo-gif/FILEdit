import { decode as decodeJpeg, encode as encodeJpeg } from "jpeg-js";
import { decode as decodePng, encode as encodePng } from "fast-png";
import { isBrowserRuntime, type RgbaImage } from "@filedit/tools-pdf/shared";

export type OutputImageFormat = "jpeg" | "png" | "webp" | "avif";

export function toRgbaBuffer(bytes: Uint8Array, mime: string): RgbaImage {
  if (mime === "image/png" || (bytes[0] === 0x89 && bytes[1] === 0x50)) {
    const decoded = decodePng(bytes);
    const { width, height, channels, data } = decoded;
    if (channels === 4) {
      return { width, height, data: new Uint8ClampedArray(data as Uint8Array) };
    }
    const out = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const o = i * 4;
      if (channels === 3) {
        out[o] = data[i * 3] ?? 0;
        out[o + 1] = data[i * 3 + 1] ?? 0;
        out[o + 2] = data[i * 3 + 2] ?? 0;
        out[o + 3] = 255;
      } else if (channels === 2) {
        const g = data[i * 2] ?? 0;
        out[o] = g;
        out[o + 1] = g;
        out[o + 2] = g;
        out[o + 3] = data[i * 2 + 1] ?? 255;
      } else {
        const g = data[i] ?? 0;
        out[o] = g;
        out[o + 1] = g;
        out[o + 2] = g;
        out[o + 3] = 255;
      }
    }
    return { width, height, data: out };
  }

  // JPEG fallback
  const decoded = decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true });
  return {
    width: decoded.width,
    height: decoded.height,
    data: new Uint8ClampedArray(decoded.data),
  };
}

export async function decodeImageUniversal(bytes: Uint8Array, mime: string): Promise<RgbaImage> {
  if (!isBrowserRuntime()) {
    try {
      const sharpSpec = "sharp";
      const sharpMod = (await import(/* @vite-ignore */ sharpSpec)) as {
        default: (input: Buffer) => {
          ensureAlpha: () => {
            raw: () => {
              toBuffer: (o: { resolveWithObject: true }) => Promise<{ data: Buffer; info: { width: number; height: number } }>;
            };
          };
        };
      };
      const res = await sharpMod.default(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      return {
        width: res.info.width,
        height: res.info.height,
        data: new Uint8ClampedArray(res.data),
      };
    } catch {
      return toRgbaBuffer(bytes, mime);
    }
  }

  if (mime === "image/png" || mime === "image/jpeg") {
    return toRgbaBuffer(bytes, mime);
  }

  if (typeof createImageBitmap === "function" && typeof OffscreenCanvas !== "undefined") {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const bmp = await createImageBitmap(new Blob([ab], { type: mime }));
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { width: canvas.width, height: canvas.height, data: new Uint8ClampedArray(id.data) };
  }

  return toRgbaBuffer(bytes, mime);
}

export async function encodeImageUniversal(
  img: RgbaImage,
  format: OutputImageFormat,
  quality = 80
): Promise<{ bytes: Uint8Array; mime: string; ext: string }> {
  if (!isBrowserRuntime()) {
    try {
      const sharpSpec = "sharp";
      const sharpMod = (await import(/* @vite-ignore */ sharpSpec)) as {
        default: (
          input: Buffer,
          opts: { raw: { width: number; height: number; channels: 4 } }
        ) => {
          jpeg: (o: { quality: number; mozjpeg?: boolean }) => { toBuffer: () => Promise<Buffer> };
          png: (o: { compressionLevel?: number }) => { toBuffer: () => Promise<Buffer> };
          webp: (o: { quality: number }) => { toBuffer: () => Promise<Buffer> };
          avif: (o: { quality: number }) => { toBuffer: () => Promise<Buffer> };
        };
      };
      const inst = sharpMod.default(Buffer.from(img.data), {
        raw: { width: img.width, height: img.height, channels: 4 },
      });
      if (format === "png") {
        return { bytes: new Uint8Array(await inst.png({ compressionLevel: 9 }).toBuffer()), mime: "image/png", ext: "png" };
      }
      if (format === "webp") {
        return { bytes: new Uint8Array(await inst.webp({ quality }).toBuffer()), mime: "image/webp", ext: "webp" };
      }
      if (format === "avif") {
        return { bytes: new Uint8Array(await inst.avif({ quality: Math.max(25, quality - 10) }).toBuffer()), mime: "image/avif", ext: "avif" };
      }
      return { bytes: new Uint8Array(await inst.jpeg({ quality, mozjpeg: true }).toBuffer()), mime: "image/jpeg", ext: "jpg" };
    } catch {
      // fall through to pure TS encoders
    }
  }

  if (format === "png") {
    return {
      bytes: encodePng({ width: img.width, height: img.height, data: img.data, channels: 4 }),
      mime: "image/png",
      ext: "png",
    };
  }
  if (format === "webp" && typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d")!;
    const id = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
    ctx.putImageData(id, 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality: quality / 100 });
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: "image/webp", ext: "webp" };
  }
  const jpg = encodeJpeg({ data: Buffer.from(img.data), width: img.width, height: img.height }, quality);
  return { bytes: new Uint8Array(jpg.data), mime: "image/jpeg", ext: "jpg" };
}

export function resizeRgba(src: RgbaImage, dstW: number, dstH: number): RgbaImage {
  const w = Math.max(1, Math.round(dstW));
  const h = Math.max(1, Math.round(dstH));
  const out = new Uint8ClampedArray(w * h * 4);
  const rx = src.width / w;
  const ry = src.height / h;

  for (let y = 0; y < h; y++) {
    const sy = Math.min(src.height - 1, (y + 0.5) * ry - 0.5);
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(src.height - 1, y0 + 1);
    const fy = Math.max(0, sy - y0);
    for (let x = 0; x < w; x++) {
      const sx = Math.min(src.width - 1, (x + 0.5) * rx - 0.5);
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(src.width - 1, x0 + 1);
      const fx = Math.max(0, sx - x0);
      const o = (y * w + x) * 4;
      const p00 = (y0 * src.width + x0) * 4;
      const p10 = (y0 * src.width + x1) * 4;
      const p01 = (y1 * src.width + x0) * 4;
      const p11 = (y1 * src.width + x1) * 4;
      for (let c = 0; c < 4; c++) {
        const top = (src.data[p00 + c] ?? 0) * (1 - fx) + (src.data[p10 + c] ?? 0) * fx;
        const bot = (src.data[p01 + c] ?? 0) * (1 - fx) + (src.data[p11 + c] ?? 0) * fx;
        out[o + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }
  return { width: w, height: h, data: out };
}

export function cropRgba(src: RgbaImage, x: number, y: number, w: number, h: number): RgbaImage {
  const x0 = Math.max(0, Math.min(src.width - 1, Math.round(x)));
  const y0 = Math.max(0, Math.min(src.height - 1, Math.round(y)));
  const cw = Math.max(1, Math.min(src.width - x0, Math.round(w)));
  const ch = Math.max(1, Math.min(src.height - y0, Math.round(h)));
  const out = new Uint8ClampedArray(cw * ch * 4);
  for (let row = 0; row < ch; row++) {
    out.set(src.data.subarray(((y0 + row) * src.width + x0) * 4, ((y0 + row) * src.width + x0 + cw) * 4), row * cw * 4);
  }
  return { width: cw, height: ch, data: out };
}

export function rotateRgba90(src: RgbaImage, angle: 90 | 180 | 270): RgbaImage {
  const { width: w, height: h, data } = src;
  if (angle === 180) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = (y * w + x) * 4;
        const d = ((h - 1 - y) * w + (w - 1 - x)) * 4;
        out[d] = data[s]!;
        out[d + 1] = data[s + 1]!;
        out[d + 2] = data[s + 2]!;
        out[d + 3] = data[s + 3]!;
      }
    }
    return { width: w, height: h, data: out };
  }
  const nw = h;
  const nh = w;
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      const nx = angle === 90 ? h - 1 - y : y;
      const ny = angle === 90 ? x : w - 1 - x;
      const d = (ny * nw + nx) * 4;
      out[d] = data[s]!;
      out[d + 1] = data[s + 1]!;
      out[d + 2] = data[s + 2]!;
      out[d + 3] = data[s + 3]!;
    }
  }
  return { width: nw, height: nh, data: out };
}

export function toDataUrl(bytes: Uint8Array, mime: string): string {
  const b64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(bytes).toString("base64")
      : btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  return `data:${mime};base64,${b64}`;
}

export async function compositeSvgOnRgba(src: RgbaImage, svgXml: string): Promise<RgbaImage> {
  if (!isBrowserRuntime()) {
    try {
      const sharpSpec = "sharp";
      const sharpMod = (await import(/* @vite-ignore */ sharpSpec)) as {
        default: (
          input: Buffer,
          opts: { raw: { width: number; height: number; channels: 4 } }
        ) => {
          composite: (layers: Array<{ input: Buffer; left: number; top: number }>) => {
            ensureAlpha: () => {
              raw: () => {
                toBuffer: (o: { resolveWithObject: true }) => Promise<{ data: Buffer; info: { width: number; height: number } }>;
              };
            };
          };
        };
      };
      const res = await sharpMod
        .default(Buffer.from(src.data), { raw: { width: src.width, height: src.height, channels: 4 } })
        .composite([{ input: Buffer.from(svgXml), left: 0, top: 0 }])
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      return { width: res.info.width, height: res.info.height, data: new Uint8ClampedArray(res.data) };
    } catch {
      return src;
    }
  }

  if (typeof OffscreenCanvas !== "undefined" && typeof createImageBitmap === "function") {
    const canvas = new OffscreenCanvas(src.width, src.height);
    const ctx = canvas.getContext("2d")!;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(src.data), src.width, src.height), 0, 0);
    const svgBlob = new Blob([svgXml], { type: "image/svg+xml" });
    const bmp = await createImageBitmap(svgBlob);
    ctx.drawImage(bmp, 0, 0, src.width, src.height);
    bmp.close();
    const id = ctx.getImageData(0, 0, src.width, src.height);
    return { width: src.width, height: src.height, data: new Uint8ClampedArray(id.data) };
  }
  return src;
}

export function escSvg(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export const ACCEPTED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
