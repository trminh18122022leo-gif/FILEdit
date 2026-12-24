import fontkit from "@pdf-lib/fontkit";
import type { PDFDocument, PDFFont } from "pdf-lib";

let regularCache: Uint8Array | null = null;
let boldCache: Uint8Array | null = null;

async function loadFontBytes(variant: "Regular" | "Bold"): Promise<Uint8Array> {
  if (variant === "Regular" && regularCache) return regularCache;
  if (variant === "Bold" && boldCache) return boldCache;

  const fileName = `NotoSans-${variant}.ttf`;
  let bytes: Uint8Array | null = null;

  // Browser / Web Worker: load precached offline font (Rule 3 — zero external CDN)
  const g = globalThis as unknown as { location?: { origin?: string } };
  if (g.location?.origin && /^https?:/.test(g.location.origin)) {
    const resp = await fetch(`${g.location.origin}/fonts/${fileName}`);
    if (!resp.ok) {
      throw new Error(`Không thể nạp font cục bộ ${fileName} (HTTP ${resp.status}).`);
    }
    bytes = new Uint8Array(await resp.arrayBuffer());
  } else {
    // Node / Vitest: resolve on disk (hidden from browser bundler)
    const fsSpec = "node:fs";
    const pathSpec = "node:path";
    const urlSpec = "node:url";
    const fsMod = (await import(/* @vite-ignore */ fsSpec)) as {
      existsSync: (p: string) => boolean;
      readFileSync: (p: string) => Uint8Array;
    };
    const pathMod = (await import(/* @vite-ignore */ pathSpec)) as {
      dirname: (p: string) => string;
      resolve: (...p: string[]) => string;
    };
    const urlMod = (await import(/* @vite-ignore */ urlSpec)) as {
      fileURLToPath: (u: string) => string;
    };

    const thisDir = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
    const candidate = pathMod.resolve(thisDir, "../../../../apps/web/public/fonts", fileName);
    if (fsMod.existsSync(candidate)) {
      bytes = new Uint8Array(fsMod.readFileSync(candidate));
    }
  }

  if (!bytes || bytes.length === 0) {
    throw new Error(`Thiếu file font offline ${fileName} trong apps/web/public/fonts/.`);
  }

  if (variant === "Regular") regularCache = bytes;
  else boldCache = bytes;
  return bytes;
}

const registeredDocs = new WeakSet<PDFDocument>();

export async function embedVietnameseFonts(
  pdfDoc: PDFDocument,
  options?: { subset?: boolean }
): Promise<{ regular: PDFFont; bold: PDFFont }> {
  if (!registeredDocs.has(pdfDoc)) {
    pdfDoc.registerFontkit(fontkit);
    registeredDocs.add(pdfDoc);
  }
  const subset = options?.subset ?? false;
  const [regBytes, boldBytes] = await Promise.all([
    loadFontBytes("Regular"),
    loadFontBytes("Bold"),
  ]);
  const [regular, bold] = await Promise.all([
    pdfDoc.embedFont(regBytes, { subset }),
    pdfDoc.embedFont(boldBytes, { subset }),
  ]);
  return { regular, bold };
}

export async function embedVietnameseRegularFont(
  pdfDoc: PDFDocument,
  options?: { subset?: boolean }
): Promise<PDFFont> {
  if (!registeredDocs.has(pdfDoc)) {
    pdfDoc.registerFontkit(fontkit);
    registeredDocs.add(pdfDoc);
  }
  const regBytes = await loadFontBytes("Regular");
  return pdfDoc.embedFont(regBytes, { subset: options?.subset ?? false });
}
