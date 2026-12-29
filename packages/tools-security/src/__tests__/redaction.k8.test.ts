import { decode as decodePng, encode as encodePng } from "fast-png";
import { PDFDocument, rgb } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectValidPdf,
  extractPdfText,
  getPdfQdf,
  loadPhase2Fixture,
  renderPdfPageViaPdftoppm,
} from "@filedit/testkit";
import { embedVietnameseFontFamily, extractPdfPagesText } from "@filedit/tools-pdf/shared";
import { redactSecurityPlugin } from "../redact";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

async function extractTextViaPdfJs(bytes: Uint8Array): Promise<string> {
  const pages = await extractPdfPagesText(bytes);
  return pages.map((p) => p.text).join(" ");
}

/** Verifies zero leak across ALL 3 independent external tools (K8). */
async function assertZeroLeak(outBytes: Uint8Array, forbidden: string): Promise<void> {
  expectValidPdf(outBytes);
  const pdftotextOut = extractPdfText(outBytes);
  const pdfjsOut = await extractTextViaPdfJs(outBytes);
  const qdfOut = getPdfQdf(outBytes);

  const needle = forbidden.toLowerCase();
  expect(pdftotextOut.toLowerCase(), `pdftotext leaked "${forbidden}"`).not.toContain(needle);
  expect(pdfjsOut.toLowerCase(), `pdf.js leaked "${forbidden}"`).not.toContain(needle);
  expect(qdfOut.toLowerCase(), `qpdf --qdf leaked "${forbidden}"`).not.toContain(needle);
}

async function makeSyntheticPdf(lines: string[], opts?: { title?: string; author?: string; subject?: string; keywords?: string[]; addFormField?: { name: string; value: string }; addAnnot?: string; addIncrementalTrailer?: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  if (opts?.title) doc.setTitle(opts.title);
  if (opts?.author) doc.setAuthor(opts.author);
  if (opts?.subject) doc.setSubject(opts.subject);
  if (opts?.keywords) doc.setKeywords(opts.keywords);

  const { regular } = await embedVietnameseFontFamily(doc, "be-vietnam-pro", { subset: true });
  const pg = doc.addPage([595.28, 841.89]);
  let y = 760;
  for (const line of lines) {
    pg.drawText(line, { x: 48, y, size: 12, font: regular, color: rgb(0.1, 0.1, 0.1) });
    y -= 24;
  }
  if (opts?.addFormField) {
    const tf = doc.getForm().createTextField(opts.addFormField.name);
    tf.setText(opts.addFormField.value);
    tf.addToPage(pg, { x: 48, y: 500, width: 240, height: 24 });
  }
  if (opts?.addAnnot) {
    const annot = doc.context.obj({
      Type: "Annot",
      Subtype: "Text",
      Rect: [48, 450, 72, 474],
      Contents: opts.addAnnot,
    });
    const ref = doc.context.register(annot);
    pg.node.addAnnot(ref);
  }
  const saved = await doc.save({ useObjectStreams: false });
  if (opts?.addIncrementalTrailer) {
    const extra = new TextEncoder().encode(`\n% ${opts.addIncrementalTrailer}\n%%EOF\n`);
    const out = new Uint8Array(saved.length + extra.length);
    out.set(saved, 0);
    out.set(extra, saved.length);
    return out;
  }
  return saved;
}

describe("K8 — Permanent Redaction Zero-Leak Suite (20 scenarios × 3 engines)", () => {
  const cases: Array<{
    id: string;
    build: () => Promise<Uint8Array>;
    secret: string;
    options: Parameters<typeof redactSecurityPlugin.run>[2];
  }> = [
    { id: "01-plain-ascii-secret", build: () => makeSyntheticPdf(["Public intro", "SECRET-ALPHA-01", "Footer ok"]), secret: "SECRET-ALPHA-01", options: { keywords: "SECRET-ALPHA-01", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "02-case-insensitive", build: () => makeSyntheticPdf(["TopSecretToken99"]), secret: "TopSecretToken99", options: { keywords: "topsecrettoken99", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "03-vn-diacritics-name", build: () => makeSyntheticPdf(["Họ tên: Trần Minh Quân"]), secret: "Trần Minh Quân", options: { keywords: "Trần Minh Quân", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "04-vn-cccd-12", build: () => makeSyntheticPdf(["Số CCCD: 001099112233"]), secret: "001099112233", options: { keywords: "001099112233", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "05-vn-bank-account", build: () => makeSyntheticPdf(["STK: 19038888777766"]), secret: "19038888777766", options: { keywords: "19038888777766", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "06-vn-tax-id", build: () => makeSyntheticPdf(["MST: 0319876543"]), secret: "0319876543", options: { keywords: "0319876543", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "07-credit-card", build: () => makeSyntheticPdf(["Card: 4532-1488-0343-6467"]), secret: "4532-1488-0343-6467", options: { keywords: "4532-1488-0343-6467", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "08-iban-de", build: () => makeSyntheticPdf(["IBAN: DE89370400440532013000"]), secret: "DE89370400440532013000", options: { keywords: "DE89370400440532013000", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "09-ssn-us", build: () => makeSyntheticPdf(["SSN: 123-45-6789"]), secret: "123-45-6789", options: { keywords: "123-45-6789", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "10-email-address", build: () => makeSyntheticPdf(["Email: hidden.user@secret.vn"]), secret: "hidden.user@secret.vn", options: { keywords: "hidden.user@secret.vn", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "11-rect-redaction", build: () => makeSyntheticPdf(["RECT-KILL-ME-11"]), secret: "RECT-KILL-ME-11", options: { keywords: "", caseSensitive: false, rectsJson: JSON.stringify([{ pageNumber: 1, x: 40, y: 65, width: 280, height: 32 }]), freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "12-freehand-redaction", build: () => makeSyntheticPdf(["FREEHAND-KILL-12"]), secret: "FREEHAND-KILL-12", options: { keywords: "", caseSensitive: false, rectsJson: "[]", freehandJson: JSON.stringify([{ pageNumber: 1, points: [{ x: 44, y: 78 }, { x: 260, y: 78 }], thickness: 28 }]), rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "13-metadata-title", build: () => makeSyntheticPdf(["Clean page body"], { title: "META-TITLE-SECRET-13" }), secret: "META-TITLE-SECRET-13", options: { keywords: "META-TITLE-SECRET-13", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "14-metadata-author", build: () => makeSyntheticPdf(["Clean page body"], { author: "AUTHOR-SECRET-14" }), secret: "AUTHOR-SECRET-14", options: { keywords: "AUTHOR-SECRET-14", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "15-metadata-subject", build: () => makeSyntheticPdf(["Clean page body"], { subject: "SUBJECT-SECRET-15" }), secret: "SUBJECT-SECRET-15", options: { keywords: "SUBJECT-SECRET-15", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "16-metadata-keywords", build: () => makeSyntheticPdf(["Clean page body"], { keywords: ["KW-SECRET-16"] }), secret: "KW-SECRET-16", options: { keywords: "KW-SECRET-16", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "17-acroform-field", build: () => makeSyntheticPdf(["Form wrapper"], { addFormField: { name: "secretField", value: "FORM-SECRET-17" } }), secret: "FORM-SECRET-17", options: { keywords: "FORM-SECRET-17", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "18-annotation-contents", build: () => makeSyntheticPdf(["Annot wrapper"], { addAnnot: "ANNOT-SECRET-18" }), secret: "ANNOT-SECRET-18", options: { keywords: "ANNOT-SECRET-18", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "19-incremental-comment", build: () => makeSyntheticPdf(["Inc wrapper"], { addIncrementalTrailer: "INCR-SECRET-19" }), secret: "INCR-SECRET-19", options: { keywords: "INCR-SECRET-19", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
    { id: "20-master-fixture-suite", build: async () => loadPhase2Fixture("redact_master_suite.pdf"), secret: "SECRET-COMMENT-1234", options: { keywords: "SECRET-COMMENT-1234\n001099123456\nSECRET-ALPHA", caseSensitive: false, rectsJson: "[]", freehandJson: "[]", rasterizeAffectedPages: true, scrubMetadata: true, dpi: 120 } },
  ];

  let passed = 0;
  for (const tc of cases) {
    it(`K8 scenario ${tc.id}: 0% leak across pdf.js, pdftotext, and qpdf --qdf`, async () => {
      const store = new MemoryFileStore();
      const inputBytes = await tc.build();
      const ref = await store.put(`${tc.id}.pdf`, "application/pdf", inputBytes);
      const res = await redactSecurityPlugin.run(makeCtx(store), [ref], tc.options);
      const outBytes = await store.getBytes(res.outputs[0]!);
      await assertZeroLeak(outBytes, tc.secret);
      passed++;
    });
  }

  it("K8 scenario 21-embedded-image-pixels: destroys embedded image pixels under redaction rect", async () => {
    const doc = await PDFDocument.create();
    const pg = doc.addPage([595.28, 841.89]);
    const w = 200;
    const h = 80;
    const redData = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      redData[i * 4] = 220;
      redData[i * 4 + 1] = 30;
      redData[i * 4 + 2] = 30;
      redData[i * 4 + 3] = 255;
    }
    const pngBytes = encodePng({ width: w, height: h, data: redData, channels: 4 });
    const img = await doc.embedPng(pngBytes);
    // Top-left (60, 120, 200x80) -> PDF bottom-left y = 841.89 - 120 - 80 = 641.89
    pg.drawImage(img, { x: 60, y: 841.89 - 120 - 80, width: 200, height: 80 });
    const inputBytes = await doc.save();

    const store = new MemoryFileStore();
    const ref = await store.put("21-embedded-image.pdf", "application/pdf", inputBytes);
    const res = await redactSecurityPlugin.run(makeCtx(store), [ref], {
      keywords: "",
      caseSensitive: false,
      rectsJson: JSON.stringify([{ pageNumber: 1, x: 60, y: 120, width: 200, height: 80 }]),
      freehandJson: "[]",
      rasterizeAffectedPages: true,
      scrubMetadata: true,
      dpi: 120,
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    await assertZeroLeak(outBytes, "SECRET-IMAGE-TOKEN");

    // Verify pixels inside redacted region are destroyed (solid black, mean luminance < 15)
    const renderedPng = renderPdfPageViaPdftoppm(outBytes, 1, 72);
    const decoded = decodePng(renderedPng);
    const ch = decoded.channels;
    let sumLum = 0;
    let count = 0;
    let redCount = 0;
    for (let y = 135; y < 185; y++) {
      for (let x = 80; x < 240; x++) {
        const idx = (y * decoded.width + x) * ch;
        const r = decoded.data[idx]!;
        const g = decoded.data[idx + 1]!;
        const b = decoded.data[idx + 2]!;
        sumLum += 0.299 * r + 0.587 * g + 0.114 * b;
        if (r > 150 && g < 80 && b < 80) redCount++;
        count++;
      }
    }
    const meanLum = sumLum / Math.max(1, count);
    expect(redCount, "original red pixels should be completely destroyed").toBe(0);
    expect(meanLum, `expected black redaction area (lum < 15), got ${meanLum.toFixed(2)}`).toBeLessThan(15);
    passed++;
  });

  it("reports 21/21 K8 scenarios verified with 0% leak", () => {
    console.info(`[K8 REDACTION] ${passed}/${cases.length + 1} scenarios passed with 0% leak across pdf.js + pdftotext + qpdf --qdf`);
    expect(passed).toBe(21);
  });
});
