import { encode as encodePng } from "fast-png";
import { PDFDocument, rgb } from "pdf-lib";
import { createWorker } from "tesseract.js";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  checkAborted,
  embedVietnameseFontFamily,
  extractPdfPagesText,
  renderSinglePdfPage,
  sanitizeBaseName,
} from "@filedit/tools-pdf/shared";
import {
  ocrSearchableOptionsSchema,
  ocrSearchableToolDescriptor,
  type OcrSearchableOptions,
} from "./ocr-searchable.meta";
import {
  detectWrongLanguageLayer,
  enhanceContrastForOcr,
  estimateSkewAngle,
  postProcessOcrText,
  rotateRgbaBilinear,
} from "./shared/image-ops";

export { ocrSearchableOptionsSchema, type OcrSearchableOptions } from "./ocr-searchable.meta";

function getBrowserOrigin(): string | null {
  const g = globalThis as unknown as { location?: { origin?: string } };
  return g.location?.origin && /^https?:/.test(g.location.origin) ? g.location.origin : null;
}

async function resolveNodeTesseractPaths(): Promise<{ cachePath: string; langPath?: string; gzip?: boolean }> {
  const osSpec = "node:os";
  const pathSpec = "node:path";
  const fsSpec = "node:fs";
  const urlSpec = "node:url";
  const osMod = (await import(/* @vite-ignore */ osSpec)) as { tmpdir: () => string };
  const pathMod = (await import(/* @vite-ignore */ pathSpec)) as { join: (...p: string[]) => string };
  const fsMod = (await import(/* @vite-ignore */ fsSpec)) as {
    mkdirSync: (p: string, o: { recursive: boolean }) => void;
    existsSync: (p: string) => boolean;
  };
  const urlMod = (await import(/* @vite-ignore */ urlSpec)) as { fileURLToPath: (u: string | URL) => string };

  const cachePath = pathMod.join(osMod.tmpdir(), "filedit-tessdata");
  fsMod.mkdirSync(cachePath, { recursive: true });

  try {
    const localTessDir = urlMod.fileURLToPath(
      new URL("../../../apps/web/public/tesseract", import.meta.url)
    );
    if (
      fsMod.existsSync(pathMod.join(localTessDir, "vie.traineddata.gz")) &&
      fsMod.existsSync(pathMod.join(localTessDir, "eng.traineddata.gz"))
    ) {
      return { cachePath, langPath: localTessDir, gzip: true };
    }
  } catch {
    // Fall back to default cachePath if relative path unavailable
  }

  return { cachePath };
}

export const ocrSearchablePlugin = defineTool<OcrSearchableOptions>({
  manifest: ocrSearchableToolDescriptor.manifest,
  options: ocrSearchableOptionsSchema,
  defaultOptions: ocrSearchableToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = ocrSearchableOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    // Auto Wrong-Language Detector on existing text layer
    const existingPages = await extractPdfPagesText(bytes);
    const existingCombined = existingPages.map((p) => p.text).join("\n");
    const langCheck = detectWrongLanguageLayer(existingCombined);

    const srcDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const totalPages = srcDoc.getPageCount();
    const langs = opts.languages
      .split(/[+,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const langList = langs.length > 0 ? langs : ["vie", "eng"];

    const browserOrigin = getBrowserOrigin();
    ctx.progress({ percent: 10, message: `Đang khởi tạo Tesseract (${langList.join("+")})...` });
    const worker = browserOrigin
      ? await createWorker(langList, 1, {
          // 100% offline local assets — ZERO cdn.jsdelivr.net fallback (Rule 3 / P0-P2-03)
          workerPath: `${browserOrigin}/tesseract/worker.min.js`,
          workerBlobURL: false,
          corePath: `${browserOrigin}/tesseract`,
          langPath: `${browserOrigin}/tesseract`,
          gzip: true,
        })
      : await createWorker(langList, 1, await resolveNodeTesseractPaths());

    const outDoc = await PDFDocument.create();
    const { regular } = await embedVietnameseFontFamily(outDoc, "be-vietnam-pro", { subset: true });
    const recognizedPages: Array<{ pageNumber: number; text: string; confidence: number; skewCorrectedDeg: number }> = [];
    const warnings: string[] = [];
    if (langCheck.wrongLanguage && !opts.forceOcr) {
      warnings.push(langCheck.reason);
    }

    try {
      for (let pNum = 1; pNum <= totalPages; pNum++) {
        checkAborted(ctx.signal);
        ctx.progress({
          percent: 15 + Math.round((pNum / totalPages) * 75),
          message: `Đang OCR trang ${pNum}/${totalPages}...`,
        });

        const rendered = await renderSinglePdfPage(bytes, pNum, opts.dpi);
        let workImg = rendered.image;
        let skewAngle = 0;

        if (opts.mode === "advanced") {
          skewAngle = estimateSkewAngle(workImg);
          if (Math.abs(skewAngle) >= 0.4) {
            workImg = rotateRgbaBilinear(workImg, skewAngle);
          }
          workImg = enhanceContrastForOcr(workImg);
        }

        const ocrPng = encodePng({ width: workImg.width, height: workImg.height, data: workImg.data, channels: 4 });
        const ocrInput =
          typeof Buffer !== "undefined"
            ? Buffer.from(ocrPng)
            : new Blob([new Uint8Array(ocrPng)], { type: "image/png" });
        const ocrRes = await worker.recognize(ocrInput);
        const rawText = ocrRes.data.text ?? "";
        const cleanText = opts.fixArchaicChars ? postProcessOcrText(rawText) : rawText.trim();
        const confidence = Number((ocrRes.data.confidence ?? 0).toFixed(1));
        recognizedPages.push({ pageNumber: pNum, text: cleanText, confidence, skewCorrectedDeg: skewAngle });

        // Build fresh searchable PDF page (Force OCR replaces any old broken text layer!)
        const bgPng = encodePng({
          width: workImg.width,
          height: workImg.height,
          data: workImg.data,
          channels: 4,
        });
        const imgEmb = await outDoc.embedPng(bgPng);
        const page = outDoc.addPage([rendered.widthPt, rendered.heightPt]);
        page.drawImage(imgEmb, { x: 0, y: 0, width: rendered.widthPt, height: rendered.heightPt });

        // Embed invisible searchable text layer (opacity ~0.001 + positioned lines)
        const lines = cleanText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        const lineStep = Math.max(12, Math.min(28, (rendered.heightPt - 80) / Math.max(1, lines.length)));
        let y = rendered.heightPt - 48;
        for (const line of lines) {
          page.drawText(line, {
            x: 36,
            y: Math.max(16, y),
            size: Math.min(12, Math.max(8, lineStep * 0.65)),
            font: regular,
            color: rgb(0, 0, 0),
            opacity: 0.001,
          });
          y -= lineStep;
        }
      }
    } finally {
      await worker.terminate();
    }

    const outBytes = await outDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`ocr_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);
    const fullText = recognizedPages.map((p) => p.text).join("\n").trim();

    return {
      outputs: [ref],
      summary: {
        vi: `Đã OCR ${totalPages} trang (${langList.join("+")}${opts.forceOcr ? ", Force OCR" : ""}) — ${fullText.length} ký tự.`,
        en: `OCR completed on ${totalPages} page(s) (${langList.join("+")}${opts.forceOcr ? ", Force OCR" : ""}) — ${fullText.length} chars.`,
      },
      warnings,
      metadata: {
        kind: "ocr.searchable",
        languages: langList,
        forceOcr: opts.forceOcr,
        wrongLanguageDetected: langCheck.wrongLanguage,
        wrongLanguageReason: langCheck.reason,
        text: fullText,
        pages: recognizedPages,
      },
    };
  },
});
