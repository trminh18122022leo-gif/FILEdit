import { PDFName, PDFNumber, PDFRawStream, type PDFDocument, type PDFImage } from "pdf-lib";
import { decode as decodeJpeg } from "jpeg-js";
import { decode as decodePng, encode as encodePng } from "fast-png";
import { zlibSync } from "fflate";

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export function isBrowserRuntime(): boolean {
  const g = globalThis as unknown as { location?: { origin?: string } };
  return Boolean(g.location?.origin && /^https?:/.test(g.location.origin));
}

export function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace(/^#/, "").trim();
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, "0").slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return { r: 0.11, g: 0.1, b: 0.09 };
  return {
    r: ((n >> 16) & 0xff) / 255,
    g: ((n >> 8) & 0xff) / 255,
    b: (n & 0xff) / 255,
  };
}

export function hexToRgb255(hex: string): { r: number; g: number; b: number } {
  const { r, g, b } = hexToRgb01(hex);
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}

export function rgbaToGray8(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const off = i * 4;
    const a = (rgba[off + 3] ?? 255) / 255;
    const r = (rgba[off] ?? 255) * a + 255 * (1 - a);
    const g = (rgba[off + 1] ?? 255) * a + 255 * (1 - a);
    const b = (rgba[off + 2] ?? 255) * a + 255 * (1 - a);
    out[i] = Math.max(0, Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
  }
  return out;
}

export type DitherMode = "none" | "floyd-steinberg" | "atkinson";

/**
 * Converts 8-bit grayscale buffer to 1-bit packed MSB-first PDF /DeviceGray stream
 * (1 = white, 0 = black).
 */
export function gray8ToPackedBw1Bit(
  gray: Uint8Array,
  width: number,
  height: number,
  threshold = 160,
  dither: DitherMode = "floyd-steinberg"
): { packed: Uint8Array; binaryGray: Uint8Array } {
  const work = new Float32Array(gray.length);
  for (let i = 0; i < gray.length; i++) work[i] = gray[i] ?? 255;

  const binaryGray = new Uint8Array(gray.length);
  const rowBytes = Math.ceil(width / 8);
  const packed = new Uint8Array(rowBytes * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const oldVal = work[idx]!;
      const isWhite = oldVal >= threshold;
      const newVal = isWhite ? 255 : 0;
      binaryGray[idx] = newVal;
      if (isWhite) {
        packed[y * rowBytes + (x >> 3)]! |= 0x80 >> (x & 7);
      }

      const err = oldVal - newVal;
      if (dither === "floyd-steinberg") {
        if (x + 1 < width) work[idx + 1]! += (err * 7) / 16;
        if (y + 1 < height) {
          if (x > 0) work[idx + width - 1]! += (err * 3) / 16;
          work[idx + width]! += (err * 5) / 16;
          if (x + 1 < width) work[idx + width + 1]! += (err * 1) / 16;
        }
      } else if (dither === "atkinson") {
        const share = err / 8;
        if (x + 1 < width) work[idx + 1]! += share;
        if (x + 2 < width) work[idx + 2]! += share;
        if (y + 1 < height) {
          if (x > 0) work[idx + width - 1]! += share;
          work[idx + width]! += share;
          if (x + 1 < width) work[idx + width + 1]! += share;
        }
        if (y + 2 < height) {
          work[idx + width * 2]! += share;
        }
      }
    }
  }

  return { packed, binaryGray };
}

export function encodeRgbaToPng(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  return encodePng({
    width,
    height,
    data: new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength),
    depth: 8,
    channels: 4,
  });
}

export function encodeGray8ToPng(gray: Uint8Array, width: number, height: number): Uint8Array {
  return encodePng({
    width,
    height,
    data: gray,
    depth: 8,
    channels: 1,
  });
}

export function encodeRgbaToRgbBytes(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const src = i * 4;
    const dst = i * 3;
    const a = (rgba[src + 3] ?? 255) / 255;
    rgb[dst] = Math.round((rgba[src] ?? 255) * a + 255 * (1 - a));
    rgb[dst + 1] = Math.round((rgba[src + 1] ?? 255) * a + 255 * (1 - a));
    rgb[dst + 2] = Math.round((rgba[src + 2] ?? 255) * a + 255 * (1 - a));
  }
  return rgb;
}

export async function decodeImageToRgba(bytes: Uint8Array, mime: string): Promise<RgbaImage> {
  const lower = mime.toLowerCase();

  if (lower === "image/png") {
    const decoded = decodePng(bytes);
    const data = new Uint8ClampedArray(decoded.width * decoded.height * 4);
    const px = decoded.data;
    const scale = decoded.depth === 16 ? 1 / 257 : 1;
    for (let i = 0; i < decoded.width * decoded.height; i++) {
      if (decoded.channels === 4) {
        data[i * 4] = Math.round((px[i * 4] ?? 0) * scale);
        data[i * 4 + 1] = Math.round((px[i * 4 + 1] ?? 0) * scale);
        data[i * 4 + 2] = Math.round((px[i * 4 + 2] ?? 0) * scale);
        data[i * 4 + 3] = Math.round((px[i * 4 + 3] ?? 255) * scale);
      } else if (decoded.channels === 3) {
        data[i * 4] = Math.round((px[i * 3] ?? 0) * scale);
        data[i * 4 + 1] = Math.round((px[i * 3 + 1] ?? 0) * scale);
        data[i * 4 + 2] = Math.round((px[i * 3 + 2] ?? 0) * scale);
        data[i * 4 + 3] = 255;
      } else if (decoded.channels === 2) {
        const v = Math.round((px[i * 2] ?? 0) * scale);
        data[i * 4] = v;
        data[i * 4 + 1] = v;
        data[i * 4 + 2] = v;
        data[i * 4 + 3] = Math.round((px[i * 2 + 1] ?? 255) * scale);
      } else {
        const v = Math.round((px[i] ?? 0) * scale);
        data[i * 4] = v;
        data[i * 4 + 1] = v;
        data[i * 4 + 2] = v;
        data[i * 4 + 3] = 255;
      }
    }
    return { width: decoded.width, height: decoded.height, data };
  }

  if (lower === "image/jpeg" || lower === "image/jpg") {
    const decoded = decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true });
    return {
      width: decoded.width,
      height: decoded.height,
      data: new Uint8ClampedArray(decoded.data),
    };
  }

  // WEBP, SVG, GIF, BMP, TIFF -> Browser OffscreenCanvas or Node sharp
  if (typeof createImageBitmap === "function" && typeof OffscreenCanvas !== "undefined") {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([ab], { type: lower });
    const bmp = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Không khởi tạo được OffscreenCanvas 2D.");
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { width: img.width, height: img.height, data: img.data };
  }

  const sharpSpec = "sharp";
  const sharpMod = (await import(/* @vite-ignore */ sharpSpec)) as {
    default: (buf: Buffer) => {
      ensureAlpha: () => {
        raw: () => {
          toBuffer: (o: { resolveWithObject: true }) => Promise<{
            data: Buffer;
            info: { width: number; height: number };
          }>;
        };
      };
    };
  };
  const res = await sharpMod.default(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  return {
    width: res.info.width,
    height: res.info.height,
    data: new Uint8ClampedArray(res.data.buffer, res.data.byteOffset, res.data.byteLength),
  };
}

export async function encodeRgbaToFormat(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  format: "png" | "jpeg" | "webp",
  quality = 0.88
): Promise<Uint8Array> {
  if (format === "png") {
    return encodeRgbaToPng(rgba, width, height);
  }

  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Không khởi tạo được OffscreenCanvas 2D.");
    const copy = new Uint8ClampedArray(rgba.byteLength);
    copy.set(rgba);
    const imgData = new ImageData(copy, width, height);
    ctx.putImageData(imgData, 0, 0);
    const blob = await canvas.convertToBlob({
      type: format === "jpeg" ? "image/jpeg" : "image/webp",
      quality,
    });
    return new Uint8Array(await blob.arrayBuffer());
  }

  // Node / Vitest
  const sharpSpec = "sharp";
  const sharpMod = (await import(/* @vite-ignore */ sharpSpec)) as {
    default: (
      buf: Buffer,
      opts: { raw: { width: number; height: number; channels: 4 } }
    ) => {
      flatten: (o: { background: string }) => {
        jpeg: (o: { quality: number }) => { toBuffer: () => Promise<Buffer> };
        webp: (o: { quality: number }) => { toBuffer: () => Promise<Buffer> };
      };
      webp: (o: { quality: number }) => { toBuffer: () => Promise<Buffer> };
    };
  };
  const base = sharpMod.default(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength), {
    raw: { width, height, channels: 4 },
  });
  const q = Math.max(10, Math.min(100, Math.round(quality * 100)));
  if (format === "jpeg") {
    return new Uint8Array(await base.flatten({ background: "#FFFFFF" }).jpeg({ quality: q }).toBuffer());
  }
  return new Uint8Array(await base.webp({ quality: q }).toBuffer());
}

/**
 * Embeds a JPEG/PNG directly, or rasterizes WEBP/SVG into PNG first.
 */
export async function embedAnyImageInPdf(
  pdfDoc: PDFDocument,
  bytes: Uint8Array,
  mime: string
): Promise<PDFImage> {
  const lower = mime.toLowerCase();
  if (lower === "image/jpeg" || lower === "image/jpg") {
    return pdfDoc.embedJpg(bytes);
  }
  if (lower === "image/png") {
    return pdfDoc.embedPng(bytes);
  }
  const rgba = await decodeImageToRgba(bytes, lower);
  const pngBytes = encodeRgbaToPng(rgba.data, rgba.width, rgba.height);
  return pdfDoc.embedPng(pngBytes);
}

/**
 * Builds a genuine PDF `/Image` XObject with `/ColorSpace /DeviceGray` and `/BitsPerComponent 8`.
 */
export function embedRawGray8Image(
  pdfDoc: PDFDocument,
  grayBytes: Uint8Array,
  width: number,
  height: number
) {
  const compressed = zlibSync(grayBytes, { level: 6 });
  const dict = pdfDoc.context.obj({
    Type: PDFName.of("XObject"),
    Subtype: PDFName.of("Image"),
    Width: PDFNumber.of(width),
    Height: PDFNumber.of(height),
    ColorSpace: PDFName.of("DeviceGray"),
    BitsPerComponent: PDFNumber.of(8),
    Filter: PDFName.of("FlateDecode"),
    Length: PDFNumber.of(compressed.byteLength),
  });
  const stream = PDFRawStream.of(dict, compressed);
  return pdfDoc.context.register(stream);
}

/**
 * Builds a genuine PDF `/Image` XObject with `/ColorSpace /DeviceGray` and `/BitsPerComponent 1`.
 */
export function embedRawBw1BitImage(
  pdfDoc: PDFDocument,
  packedBits: Uint8Array,
  width: number,
  height: number
) {
  const compressed = zlibSync(packedBits, { level: 6 });
  const dict = pdfDoc.context.obj({
    Type: PDFName.of("XObject"),
    Subtype: PDFName.of("Image"),
    Width: PDFNumber.of(width),
    Height: PDFNumber.of(height),
    ColorSpace: PDFName.of("DeviceGray"),
    BitsPerComponent: PDFNumber.of(1),
    Filter: PDFName.of("FlateDecode"),
    Length: PDFNumber.of(compressed.byteLength),
  });
  const stream = PDFRawStream.of(dict, compressed);
  return pdfDoc.context.register(stream);
}

/**
 * Builds a genuine PDF `/Image` XObject with `/ColorSpace /DeviceRGB` and `/BitsPerComponent 8`.
 */
export function embedRawRgb8Image(
  pdfDoc: PDFDocument,
  rgbBytes: Uint8Array,
  width: number,
  height: number
) {
  const compressed = zlibSync(rgbBytes, { level: 6 });
  const dict = pdfDoc.context.obj({
    Type: PDFName.of("XObject"),
    Subtype: PDFName.of("Image"),
    Width: PDFNumber.of(width),
    Height: PDFNumber.of(height),
    ColorSpace: PDFName.of("DeviceRGB"),
    BitsPerComponent: PDFNumber.of(8),
    Filter: PDFName.of("FlateDecode"),
    Length: PDFNumber.of(compressed.byteLength),
  });
  const stream = PDFRawStream.of(dict, compressed);
  return pdfDoc.context.register(stream);
}
