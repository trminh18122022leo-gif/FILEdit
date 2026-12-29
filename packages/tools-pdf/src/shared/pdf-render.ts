import type * as PdfjsNs from "pdfjs-dist/legacy/build/pdf.mjs";
import { isBrowserRuntime, type RgbaImage } from "./image-utils";

export interface PdfOutlineItem {
  title: string;
  pageNumber: number; // 1-based
  level: number; // 1-based
}

export interface PdfPageText {
  pageNumber: number;
  text: string;
}

export interface PdfTextSpan {
  pageNumber: number;
  text: string;
  x: number; // PDF bottom-left X (pt)
  y: number; // PDF bottom-left baseline Y (pt)
  width: number; // pt
  height: number; // pt
  fontSize: number; // pt
  fontName: string;
  pageWidthPt: number;
  pageHeightPt: number;
}

type PdfjsModule = typeof PdfjsNs;

let cachedPdfjs: PdfjsModule | null = null;

async function getPdfjs(): Promise<PdfjsModule> {
  if (cachedPdfjs) return cachedPdfjs;
  const mod = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as PdfjsModule;
  if (isBrowserRuntime()) {
    const g = globalThis as unknown as { location: { origin: string } };
    mod.GlobalWorkerOptions.workerSrc = `${g.location.origin}/pdfjs/pdf.worker.min.mjs`;
  }
  cachedPdfjs = mod;
  return mod;
}

function makeDocParams(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const g = globalThis as unknown as { location?: { origin?: string } };
  const standardFontDataUrl =
    isBrowserRuntime() && g.location?.origin
      ? `${g.location.origin}/pdfjs/standard_fonts/`
      : undefined;
  return {
    data: copy,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
    ...(standardFontDataUrl ? { standardFontDataUrl } : {}),
  };
}

interface CanvasLike {
  width: number;
  height: number;
  getContext: (type: "2d") => {
    fillStyle: string;
    fillRect: (x: number, y: number, w: number, h: number) => void;
    getImageData: (x: number, y: number, w: number, h: number) => { data: Uint8ClampedArray };
  } | null;
}

async function createCanvas(width: number, height: number): Promise<CanvasLike> {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(w, h) as unknown as CanvasLike;
  }
  const canvasSpec = "@napi-rs/canvas";
  const canvasMod = (await import(/* @vite-ignore */ canvasSpec)) as {
    createCanvas: (cw: number, ch: number) => CanvasLike;
  };
  return canvasMod.createCanvas(w, h);
}

/**
 * Renders selected (or all) pages of a PDF into RGBA buffers using `pdfjs-dist` (Apache-2.0).
 * Keeps a single PDF document open across pages for speed and low memory overhead.
 */
export async function renderPdfPages(
  bytes: Uint8Array,
  dpi = 120,
  pageNumbers?: number[]
): Promise<Array<{ pageNumber: number; widthPt: number; heightPt: number; image: RgbaImage }>> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument(makeDocParams(bytes));
  const doc = await loadingTask.promise;

  try {
    const scale = dpi / 72;
    const targets =
      pageNumbers && pageNumbers.length > 0
        ? pageNumbers.filter((n) => n >= 1 && n <= doc.numPages)
        : Array.from({ length: doc.numPages }, (_, i) => i + 1);

    const results: Array<{
      pageNumber: number;
      widthPt: number;
      heightPt: number;
      image: RgbaImage;
    }> = [];

    for (const pageNum of targets) {
      const page = await doc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale });
      const width = Math.max(1, Math.ceil(viewport.width));
      const height = Math.max(1, Math.ceil(viewport.height));
      const canvas = await createCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Không khởi tạo được canvas 2D để render trang PDF.");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);

      await page.render({
        canvas: canvas as unknown as HTMLCanvasElement,
        canvasContext: ctx as unknown as CanvasRenderingContext2D,
        viewport,
      }).promise;

      const imgData = ctx.getImageData(0, 0, width, height);
      results.push({
        pageNumber: pageNum,
        widthPt: baseViewport.width,
        heightPt: baseViewport.height,
        image: {
          width,
          height,
          data: new Uint8ClampedArray(imgData.data),
        },
      });
      page.cleanup();
    }

    return results;
  } finally {
    await loadingTask.destroy();
  }
}

export async function renderSinglePdfPage(
  bytes: Uint8Array,
  pageNumber: number,
  dpi = 120
): Promise<{ widthPt: number; heightPt: number; image: RgbaImage }> {
  const list = await renderPdfPages(bytes, dpi, [pageNumber]);
  const first = list[0];
  if (!first) {
    throw new Error(`Không tìm thấy trang ${pageNumber} để render.`);
  }
  return first;
}

export async function extractPdfPagesText(bytes: Uint8Array): Promise<PdfPageText[]> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument(makeDocParams(bytes));
  const doc = await loadingTask.promise;
  try {
    const pages: PdfPageText[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      pages.push({ pageNumber: p, text });
      page.cleanup();
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Extracts line-grouped text spans with exact PDF bottom-left coordinates (pt) via `pdfjs-dist` (ADR-002).
 * Merges consecutive text items on the same baseline so multi-run Vietnamese strings match reliably.
 */
export async function extractPageTextSpans(
  bytes: Uint8Array,
  pageNumbers?: number[]
): Promise<PdfTextSpan[]> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument(makeDocParams(bytes));
  const doc = await loadingTask.promise;
  try {
    const targets =
      pageNumbers && pageNumbers.length > 0
        ? pageNumbers.filter((n) => n >= 1 && n <= doc.numPages)
        : Array.from({ length: doc.numPages }, (_, i) => i + 1);

    const spans: PdfTextSpan[] = [];

    for (const p of targets) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const styleMap = content.styles as Record<string, { fontFamily?: string }> | undefined;

      interface RawItem {
        str: string;
        x: number;
        y: number;
        width: number;
        height: number;
        fontSize: number;
        fontName: string;
      }

      const rawItems: RawItem[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str) continue;
        const tr = item.transform as number[];
        const fontSize = Math.max(4, Math.hypot(tr[0] ?? 10, tr[1] ?? 0) || Math.abs(tr[3] ?? 10));
        const x = tr[4] ?? 0;
        const y = tr[5] ?? 0;
        const width = Math.max(0, item.width || 0);
        const height = Math.max(fontSize, item.height || fontSize);
        const styleFamily = styleMap?.[item.fontName]?.fontFamily ?? "";
        const fontName = `${item.fontName || ""} ${styleFamily}`.trim();
        rawItems.push({ str: item.str, x, y, width, height, fontSize, fontName });
      }

      // Group items sharing a baseline (within 3pt tolerance) sorted top-to-bottom, left-to-right
      rawItems.sort((a, b) => {
        if (Math.abs(a.y - b.y) > 3) return b.y - a.y;
        return a.x - b.x;
      });

      const lines: RawItem[][] = [];
      for (const item of rawItems) {
        const lastLine = lines[lines.length - 1];
        if (lastLine && Math.abs(lastLine[0]!.y - item.y) <= Math.max(3, item.fontSize * 0.35)) {
          lastLine.push(item);
        } else {
          lines.push([item]);
        }
      }

      for (const line of lines) {
        line.sort((a, b) => a.x - b.x);
        let text = "";
        let minX = line[0]!.x;
        let maxX = line[0]!.x + line[0]!.width;
        let baseY = line[0]!.y;
        let maxH = line[0]!.height;
        let avgFontSize = line[0]!.fontSize;
        const fontName = line[0]!.fontName;

        for (let i = 0; i < line.length; i++) {
          const cur = line[i]!;
          if (i > 0) {
            const prev = line[i - 1]!;
            const gap = cur.x - (prev.x + prev.width);
            if (gap > Math.max(12, cur.fontSize * 1.4) && !text.endsWith("\t") && !cur.str.startsWith("\t")) {
              text += "\t";
            } else if (gap > Math.max(1.5, cur.fontSize * 0.18) && !text.endsWith(" ") && !cur.str.startsWith(" ")) {
              text += " ";
            }
          }
          text += cur.str;
          minX = Math.min(minX, cur.x);
          maxX = Math.max(maxX, cur.x + cur.width);
          maxH = Math.max(maxH, cur.height);
          avgFontSize = Math.max(avgFontSize, cur.fontSize);
          baseY = cur.y;
        }

        const trimmed = text.trim();
        if (!trimmed) continue;
        spans.push({
          pageNumber: p,
          text: trimmed,
          x: minX,
          y: baseY,
          width: Math.max(4, maxX - minX),
          height: maxH,
          fontSize: avgFontSize,
          fontName,
          pageWidthPt: viewport.width,
          pageHeightPt: viewport.height,
        });
      }

      page.cleanup();
    }

    return spans;
  } finally {
    await loadingTask.destroy();
  }
}

export async function getPdfOutlines(bytes: Uint8Array): Promise<PdfOutlineItem[]> {
  const pdfjs = await getPdfjs();
  const loadingTask = pdfjs.getDocument(makeDocParams(bytes));
  const doc = await loadingTask.promise;
  try {
    const outline = await doc.getOutline();
    if (!outline || outline.length === 0) return [];

    const items: PdfOutlineItem[] = [];
    const resolveDestPage = async (dest: unknown): Promise<number | null> => {
      try {
        let resolved: unknown[] | null = null;
        if (typeof dest === "string") {
          resolved = (await doc.getDestination(dest)) as unknown[] | null;
        } else if (Array.isArray(dest)) {
          resolved = dest;
        }
        if (resolved && resolved[0]) {
          const idx = await doc.getPageIndex(resolved[0] as Parameters<typeof doc.getPageIndex>[0]);
          return idx + 1;
        }
      } catch {
        return null;
      }
      return null;
    };

    const walk = async (nodes: typeof outline, level: number) => {
      for (const node of nodes) {
        const pageNum = await resolveDestPage(node.dest);
        if (pageNum !== null) {
          items.push({ title: node.title || `Mục ${items.length + 1}`, pageNumber: pageNum, level });
        }
        if (node.items && node.items.length > 0) {
          await walk(node.items, level + 1);
        }
      }
    };
    await walk(outline, 1);
    return items;
  } finally {
    await loadingTask.destroy();
  }
}

/**
 * Computes whiteness fraction and tight bounding box of non-white content on an RGBA image.
 */
export function analyzePagePixels(image: RgbaImage, whiteThreshold = 245): {
  whiteRatio: number;
  nonWhiteCount: number;
  totalPixels: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number } | null;
} {
  const { width, height, data } = image;
  const totalPixels = width * height;
  let nonWhiteCount = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 4;
      const r = data[off] ?? 255;
      const g = data[off + 1] ?? 255;
      const b = data[off + 2] ?? 255;
      if (r < whiteThreshold || g < whiteThreshold || b < whiteThreshold) {
        nonWhiteCount += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  return {
    whiteRatio: totalPixels > 0 ? (totalPixels - nonWhiteCount) / totalPixels : 1,
    nonWhiteCount,
    totalPixels,
    bounds: maxX >= minX && maxY >= minY ? { minX, minY, maxX, maxY } : null,
  };
}
