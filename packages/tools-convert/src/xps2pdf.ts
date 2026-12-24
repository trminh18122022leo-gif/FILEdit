import { unzipSync } from "fflate";
import { XMLParser } from "fast-xml-parser";
import { PDFDocument, rgb, type PDFImage } from "pdf-lib";
import { assertSafePath, validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedAnyImageInPdf,
  embedVietnameseFonts,
  hexToRgb01,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import { xps2pdfToolDescriptor, type Xps2PdfOptions } from "./xps2pdf.meta";

export { xps2pdfOptionsSchema, type Xps2PdfOptions } from "./xps2pdf.meta";

const PX96_TO_PT = 72 / 96;

function asArray<T>(val: T | T[] | undefined): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function resolvePackagePath(baseDir: string, rawRef: string): string {
  const cleaned = rawRef.trim().replace(/\\/g, "/");
  if (!cleaned) return "";
  if (cleaned.startsWith("/")) {
    return assertSafePath(cleaned.slice(1));
  }
  const combined = baseDir ? `${baseDir}/${cleaned}` : cleaned;
  // Normalize internal relative segments safely
  const segs: string[] = [];
  for (const s of combined.split("/")) {
    if (!s || s === ".") continue;
    if (s === "..") {
      if (segs.length === 0) {
        throw new Error(`Path traversal detected inside XPS reference: ${rawRef}`);
      }
      segs.pop();
    } else {
      segs.push(s);
    }
  }
  return assertSafePath(segs.join("/"));
}

function parseColor(raw: unknown): ReturnType<typeof rgb> | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.trim();
  if (!s.startsWith("#")) return null;
  const hex = s.slice(1);
  // XPS supports #AARRGGBB or #RRGGBB
  const rgbHex = hex.length === 8 ? hex.slice(2) : hex;
  const c = hexToRgb01(rgbHex);
  return rgb(c.r, c.g, c.b);
}

function parseRectFromPathData(data: string): { x: number; y: number; w: number; h: number } | null {
  const pts = [...data.matchAll(/(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)/g)].map((m) => ({
    x: Number.parseFloat(m[1]!),
    y: Number.parseFloat(m[2]!),
  }));
  if (pts.length < 2) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  if (maxX <= minX && maxY <= minY) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function dirnamePosix(p: string): string {
  const idx = p.lastIndexOf("/");
  return idx >= 0 ? p.slice(0, idx) : "";
}

export const xps2pdfPlugin = defineTool<Xps2PdfOptions>({
  ...xps2pdfToolDescriptor,
  async run(ctx, input) {
    checkAborted(ctx.signal);
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp .xps hoặc .oxps.");
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(
      bytes,
      ["application/vnd.ms-xpsdocument", "application/oxps", "application/zip"],
      ref.mime
    );
    if (!check.ok) throw new Error(`Tệp XPS/OXPS không hợp lệ: ${check.error}`);

    ctx.progress({ percent: 15, message: "Đang giải nén an toàn gói XPS/OXPS..." });
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(bytes);
    } catch {
      throw new Error("Không thể giải nén tệp XPS/OXPS (tệp ZIP bị hỏng).");
    }

    // Rule 6: Strict Zip Slip check on EVERY entry (both `/` and `\`)
    const safeMap = new Map<string, Uint8Array>();
    for (const [entryName, data] of Object.entries(entries)) {
      const normalized = assertSafePath(entryName);
      safeMap.set(normalized.toLowerCase(), data);
    }

    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      removeNSPrefix: true,
    });
    const td = new TextDecoder("utf-8");

    const readXml = (pkgPath: string) => {
      const buf = safeMap.get(pkgPath.toLowerCase());
      if (!buf) return null;
      return parser.parse(td.decode(buf)) as Record<string, unknown>;
    };

    // Locate FixedDocumentSequence -> FixedDocument -> FixedPage paths
    let fdseqPath = "FixedDocSeq.fdseq";
    const rels = readXml("_rels/.rels");
    if (rels?.Relationships && typeof rels.Relationships === "object") {
      const relList = asArray(
        (rels.Relationships as { Relationship?: unknown }).Relationship
      ) as Array<Record<string, string>>;
      const fixedRep = relList.find(
        (r) =>
          typeof r["@_Type"] === "string" && r["@_Type"].toLowerCase().includes("fixedrepresentation")
      );
      if (fixedRep?.["@_Target"]) {
        fdseqPath = resolvePackagePath("", fixedRep["@_Target"]);
      }
    }

    const fpagePaths: string[] = [];
    const fdseqXml = readXml(fdseqPath);
    if (fdseqXml?.FixedDocumentSequence) {
      const docs = asArray(
        (fdseqXml.FixedDocumentSequence as { DocumentReference?: unknown }).DocumentReference
      ) as Array<Record<string, string>>;
      const fdseqDir = dirnamePosix(fdseqPath);
      for (const docRef of docs) {
        if (!docRef?.["@_Source"]) continue;
        const fdocPath = resolvePackagePath(fdseqDir, docRef["@_Source"]);
        const fdocXml = readXml(fdocPath);
        const fdocDir = dirnamePosix(fdocPath);
        if (fdocXml?.FixedDocument) {
          const pages = asArray(
            (fdocXml.FixedDocument as { PageContent?: unknown }).PageContent
          ) as Array<Record<string, string>>;
          for (const pc of pages) {
            if (pc?.["@_Source"]) {
              fpagePaths.push(resolvePackagePath(fdocDir, pc["@_Source"]));
            }
          }
        }
      }
    }

    // Fallback: collect all .fpage entries in sorted order
    if (fpagePaths.length === 0) {
      for (const key of Array.from(safeMap.keys()).sort()) {
        if (key.endsWith(".fpage")) fpagePaths.push(key);
      }
    }

    if (fpagePaths.length === 0) {
      throw new Error("Không tìm thấy trang nội dung (.fpage) hợp lệ trong gói XPS/OXPS.");
    }

    const pdfDoc = await PDFDocument.create();
    const { regular } = await embedVietnameseFonts(pdfDoc);
    const imageCache = new Map<string, PDFImage>();

    const renderNode = async (
      node: Record<string, unknown>,
      pdfPage: ReturnType<PDFDocument["addPage"]>,
      pageH: number,
      pageDir: string,
      ox = 0,
      oy = 0
    ) => {
      // Paths (rectangles, lines, ImageBrush fills)
      for (const pNode of asArray(node.Path) as Array<Record<string, unknown>>) {
        const dStr = typeof pNode["@_Data"] === "string" ? pNode["@_Data"] : "";
        const rect = dStr ? parseRectFromPathData(dStr) : null;
        if (!rect) continue;

        const rx = (ox + rect.x) * PX96_TO_PT;
        const rw = rect.w * PX96_TO_PT;
        const rh = rect.h * PX96_TO_PT;
        const ry = pageH - (oy + rect.y + rect.h) * PX96_TO_PT;

        // Check ImageBrush inside <Path.Fill>
        const pathFill = pNode["Path.Fill"] as { ImageBrush?: { "@_ImageSource"?: string } } | undefined;
        const imgSource = pathFill?.ImageBrush?.["@_ImageSource"];
        if (imgSource) {
          const imgPath = resolvePackagePath(pageDir, imgSource).toLowerCase();
          let embedded = imageCache.get(imgPath);
          if (!embedded) {
            const imgBytes = safeMap.get(imgPath);
            if (imgBytes) {
              const mime = imgPath.endsWith(".jpg") || imgPath.endsWith(".jpeg")
                ? "image/jpeg"
                : imgPath.endsWith(".webp")
                  ? "image/webp"
                  : "image/png";
              embedded = await embedAnyImageInPdf(pdfDoc, imgBytes, mime);
              imageCache.set(imgPath, embedded);
            }
          }
          if (embedded) {
            pdfPage.drawImage(embedded, { x: rx, y: ry, width: rw, height: rh });
          }
        }

        const fillColor = parseColor(pNode["@_Fill"]);
        const strokeColor = parseColor(pNode["@_Stroke"]);
        const strokeW = Number.parseFloat(String(pNode["@_StrokeThickness"] ?? "1")) * PX96_TO_PT;

        if (fillColor || strokeColor) {
          pdfPage.drawRectangle({
            x: rx,
            y: ry,
            width: Math.max(0.5, rw),
            height: Math.max(0.5, rh),
            ...(fillColor ? { color: fillColor } : {}),
            ...(strokeColor ? { borderColor: strokeColor, borderWidth: strokeW } : {}),
          });
        }
      }

      // Glyphs (text with Vietnamese Unicode)
      for (const gNode of asArray(node.Glyphs) as Array<Record<string, unknown>>) {
        const text = typeof gNode["@_UnicodeString"] === "string" ? gNode["@_UnicodeString"] : "";
        if (!text) continue;
        const x = (ox + Number.parseFloat(String(gNode["@_OriginX"] ?? "0"))) * PX96_TO_PT;
        const y = pageH - (oy + Number.parseFloat(String(gNode["@_OriginY"] ?? "0"))) * PX96_TO_PT;
        const size = Math.max(
          4,
          Number.parseFloat(String(gNode["@_FontRenderingEmSize"] ?? "12")) * PX96_TO_PT
        );
        const color = parseColor(gNode["@_Fill"]) ?? rgb(0.11, 0.098, 0.09);
        pdfPage.drawText(text, { x, y, size, font: regular, color });
      }

      // Nested Canvas
      for (const cNode of asArray(node.Canvas) as Array<Record<string, unknown>>) {
        await renderNode(cNode, pdfPage, pageH, pageDir, ox, oy);
      }
    };

    for (let i = 0; i < fpagePaths.length; i++) {
      checkAborted(ctx.signal);
      const fpPath = fpagePaths[i]!;
      const fpXml = readXml(fpPath);
      const fpNode = fpXml?.FixedPage as Record<string, unknown> | undefined;
      if (!fpNode) continue;

      const wPt = Number.parseFloat(String(fpNode["@_Width"] ?? "793.76")) * PX96_TO_PT;
      const hPt = Number.parseFloat(String(fpNode["@_Height"] ?? "1122.56")) * PX96_TO_PT;
      const pdfPage = pdfDoc.addPage([wPt, hPt]);
      await renderNode(fpNode, pdfPage, hPt, dirnamePosix(fpPath));
      ctx.progress({ percent: Math.round(35 + ((i + 1) / fpagePaths.length) * 60) });
    }

    if (pdfDoc.getPageCount() === 0) {
      throw new Error("Không thể render trang nào từ gói XPS/OXPS.");
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(
      `${sanitizeBaseName(ref.name)}.pdf`,
      "application/pdf",
      outBytes
    );
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã chuyển đổi XPS/OXPS (${pdfDoc.getPageCount()} trang) sang PDF cục bộ.`,
        en: `Converted XPS/OXPS (${pdfDoc.getPageCount()} page(s)) to PDF locally.`,
      },
      metadata: { pageCount: pdfDoc.getPageCount() },
    };
  },
});
