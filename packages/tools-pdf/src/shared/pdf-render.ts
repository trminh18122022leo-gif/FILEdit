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
