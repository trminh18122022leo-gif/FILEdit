import type { RgbaImage } from "@filedit/tools-pdf/shared";

/**
 * Pure TypeScript image preprocessing utilities for OCR & Scan Tools (zero native bindings,
 * runs identically in Node/Vitest and Browser Web Worker).
 */
export function rotateRgbaBilinear(src: RgbaImage, angleDeg: number): RgbaImage {
  if (Math.abs(angleDeg) < 0.05) return src;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const { width: w, height: h, data } = src;
  const cx = w / 2;
  const cy = h / 2;
  const out = new Uint8ClampedArray(w * h * 4);
  out.fill(255);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const sx = dx * cos + dy * sin + cx;
      const sy = -dx * sin + dy * cos + cy;
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      const off = (y * w + x) * 4;
      if (ix >= 0 && iy >= 0 && ix + 1 < w && iy + 1 < h) {
        const fx = sx - ix;
        const fy = sy - iy;
        const o00 = (iy * w + ix) * 4;
        const o10 = o00 + 4;
        const o01 = o00 + w * 4;
        const o11 = o01 + 4;
        for (let c = 0; c < 3; c++) {
          const v0 = (data[o00 + c] ?? 255) * (1 - fx) + (data[o10 + c] ?? 255) * fx;
          const v1 = (data[o01 + c] ?? 255) * (1 - fx) + (data[o11 + c] ?? 255) * fx;
          out[off + c] = Math.round(v0 * (1 - fy) + v1 * fy);
        }
        out[off + 3] = 255;
      }
    }
  }
  return { width: w, height: h, data: out };
}

/**
 * Estimates skew angle (degrees) via horizontal projection profile variance maximization.
 */
export function estimateSkewAngle(src: RgbaImage): number {
  const step = Math.max(1, Math.floor(Math.max(src.width, src.height) / 420));
  const sw = Math.max(1, Math.floor(src.width / step));
  const sh = Math.max(1, Math.floor(src.height / step));
  const binary = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const off = (y * step * src.width + x * step) * 4;
      const lum = 0.299 * (src.data[off] ?? 255) + 0.587 * (src.data[off + 1] ?? 255) + 0.114 * (src.data[off + 2] ?? 255);
      binary[y * sw + x] = lum < 185 ? 1 : 0;
    }
  }

  const scoreAngle = (deg: number): number => {
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const cx = sw / 2;
    const cy = sh / 2;
    const rows = new Int32Array(sh);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        if (!binary[y * sw + x]) continue;
        const ry = Math.round(-(x - cx) * sin + (y - cy) * cos + cy);
        if (ry >= 0 && ry < sh) rows[ry] = (rows[ry] ?? 0) + 1;
      }
    }
    let varSum = 0;
    for (let y = 1; y < sh; y++) {
      const d = (rows[y] ?? 0) - (rows[y - 1] ?? 0);
      varSum += d * d;
    }
    return varSum;
  };

  let bestAngle = 0;
  let bestScore = -1;
  for (let a = -10; a <= 10; a += 0.5) {
    const s = scoreAngle(a);
    if (s > bestScore) {
      bestScore = s;
      bestAngle = a;
    }
  }
  const coarseBest = bestAngle;
  for (let a = coarseBest - 0.6; a <= coarseBest + 0.6; a += 0.15) {
    const s = scoreAngle(a);
    if (s > bestScore) {
      bestScore = s;
      bestAngle = a;
    }
  }
  return Math.round(bestAngle * 100) / 100;
}

/**
 * Stretches contrast and whitens near-white paper background to improve OCR accuracy.
 */
export function enhanceContrastForOcr(src: RgbaImage): RgbaImage {
  const out = new Uint8ClampedArray(src.data.length);
  for (let i = 0; i < src.data.length; i += 4) {
    const lum = 0.299 * (src.data[i] ?? 255) + 0.587 * (src.data[i + 1] ?? 255) + 0.114 * (src.data[i + 2] ?? 255);
    const v = lum >= 220 ? 255 : lum <= 50 ? 0 : Math.round(((lum - 50) / 170) * 255);
    out[i] = v;
    out[i + 1] = v;
    out[i + 2] = v;
    out[i + 3] = 255;
  }
  return { width: src.width, height: src.height, data: out };
}

/**
 * Crops uniform outer dark/shadow margins from scanned pages.
 */
export function autoCropBorders(src: RgbaImage, padPx = 8): { image: RgbaImage; cropped: boolean; box: { x: number; y: number; width: number; height: number } } {
  const { width: w, height: h, data } = src;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const off = (y * w + x) * 4;
      const lum = 0.299 * (data[off] ?? 255) + 0.587 * (data[off + 1] ?? 255) + 0.114 * (data[off + 2] ?? 255);
      if (lum > 100 && lum < 245) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) {
    return { image: src, cropped: false, box: { x: 0, y: 0, width: w, height: h } };
  }
  const x0 = Math.max(0, minX - padPx);
  const y0 = Math.max(0, minY - padPx);
  const x1 = Math.min(w, maxX + padPx);
  const y1 = Math.min(h, maxY + padPx);
  const cw = Math.max(1, x1 - x0);
  const ch = Math.max(1, y1 - y0);
  if (cw >= w - 6 && ch >= h - 6) {
    return { image: src, cropped: false, box: { x: 0, y: 0, width: w, height: h } };
  }
  const out = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    out.set(data.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + cw) * 4), y * cw * 4);
  }
  return { image: { width: cw, height: ch, data: out }, cropped: true, box: { x: x0, y: y0, width: cw, height: ch } };
}

/**
 * Post-processes OCR text: fixes Fraktur long-s (`ſ` -> `s`), dotless `ı` -> `i`, and `İ` -> `I`.
 */
export function postProcessOcrText(raw: string): string {
  return raw
    .replace(/\uFB01/g, "fi") // ﬁ -> fi
    .replace(/\uFB02/g, "fl") // ﬂ -> fl
    .replace(/\u017f/g, "s") // ſ -> s
    .replace(/\u0131/g, "i") // ı -> i
    .replace(/\u0130/g, "I") // İ -> I
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\r\n/g, "\n")
    .trim();
}

/**
 * Detects corrupted / mojibake / wrong-language hidden text layer on scanned PDFs.
 */
export function detectWrongLanguageLayer(existingText: string): { wrongLanguage: boolean; reason: string } {
  const trimmed = existingText.trim();
  if (!trimmed) return { wrongLanguage: false, reason: "" };
  const mojibakeHits = (trimmed.match(/[ÃÂØ¶§¤¥€£¢¿¡\uFFFD]/g) ?? []).length;
  const questionHits = (trimmed.match(/\?/g) ?? []).length;
  const ratio = (mojibakeHits + questionHits) / Math.max(1, trimmed.length);
  if (mojibakeHits >= 2 || ratio >= 0.08) {
    return {
      wrongLanguage: true,
      reason: "Phát hiện lớp chữ OCR cũ bị lỗi mã hóa / sai ngôn ngữ — khuyến nghị chạy Force OCR.",
    };
  }
  return { wrongLanguage: false, reason: "" };
}
