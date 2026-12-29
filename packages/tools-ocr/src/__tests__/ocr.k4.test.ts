import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import { expectValidPdf, extractPdfText, loadPhase2Fixture } from "@filedit/testkit";
import { ocrScanToolsPlugin } from "../ocr-scan-tools";
import { ocrSearchablePlugin } from "../ocr-searchable";
import { detectWrongLanguageLayer, postProcessOcrText } from "../shared/image-ops";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
    }
  }
  return dp[m]![n]!;
}

function computeCer(hypothesis: string, reference: string): number {
  const norm = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
  const h = norm(hypothesis);
  const r = norm(reference);
  return levenshtein(h, r) / Math.max(1, r.length);
}

const GROUND_TRUTH_CLEAN_VN =
  "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM Hợp đồng cung cấp dịch vụ phần mềm FILEdit Mã số CCCD: 001099000123 Điện thoại: 0901234567";

const GROUND_TRUTH_SKEWED_VN =
  "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM Hợp đồng dịch vụ số 2026 Số CCCD: 001099000123";

describe("K4 — OCR Multilingual (vie+eng) CER & Scan Tools", () => {
  it("post-processes archaic Fraktur ſ->s and dotless ı->i cleanly", () => {
    expect(postProcessOcrText("ﬁle ſample dırectory")).toBe("file sample directory");
  });

  it("detects corrupted / wrong-language OCR text layer", () => {
    const check = detectWrongLanguageLayer("§¶¤¦¥ ©®™ □□□    ?? ?? @@ ##");
    expect(check.wrongLanguage).toBe(true);
  });

  it("ocr.searchable achieves K4 CER <= 5% on clean Vietnamese scan", async () => {
    const store = new MemoryFileStore();
    const bytes = loadPhase2Fixture("ocr_clean_vn_scan.pdf");
    const ref = await store.put("ocr_clean_vn_scan.pdf", "application/pdf", bytes);

    const res = await ocrSearchablePlugin.run(makeCtx(store), [ref], {
      languages: "vie+eng",
      mode: "advanced",
      forceOcr: false,
      dpi: 240,
      fixArchaicChars: true,
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    const recognized = extractPdfText(outBytes);
    const cer = computeCer(recognized, GROUND_TRUTH_CLEAN_VN);
    console.info(`[K4 OCR CLEAN] CER=${(cer * 100).toFixed(2)}% | text="${recognized.slice(0, 120)}"`);
    expect(cer).toBeLessThanOrEqual(0.05);
  }, 120000);

  it("ocr.searchable achieves K4 CER <= 12% on skewed & noisy Vietnamese scan", async () => {
    const store = new MemoryFileStore();
    const bytes = loadPhase2Fixture("ocr_skewed_noisy_vn_scan.pdf");
    const ref = await store.put("ocr_skewed_noisy_vn_scan.pdf", "application/pdf", bytes);

    const res = await ocrSearchablePlugin.run(makeCtx(store), [ref], {
      languages: "vie+eng",
      mode: "advanced",
      forceOcr: false,
      dpi: 240,
      fixArchaicChars: true,
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    const recognized = extractPdfText(outBytes);
    const cer = computeCer(recognized, GROUND_TRUTH_SKEWED_VN);
    console.info(`[K4 OCR SKEWED] CER=${(cer * 100).toFixed(2)}% | text="${recognized.slice(0, 120)}"`);
    expect(cer).toBeLessThanOrEqual(0.12);
  }, 120000);

  it("ocr.searchable warns on wrong-language layer and recovers via Force OCR", async () => {
    const store = new MemoryFileStore();
    const bytes = loadPhase2Fixture("ocr_wrong_lang_pdf.pdf");
    const ref = await store.put("ocr_wrong_lang_pdf.pdf", "application/pdf", bytes);

    const res = await ocrSearchablePlugin.run(makeCtx(store), [ref], {
      languages: "vie+eng",
      mode: "advanced",
      forceOcr: true,
      dpi: 220,
      fixArchaicChars: true,
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    expect((res.metadata as Record<string, unknown>)?.wrongLanguageDetected).toBe(true);
    const recovered = extractPdfText(outBytes);
    expect(recovered).not.toContain("Ã¦");
    expect(recovered).not.toContain("GARBLED WRONG LANG");
    expect(recovered.trim().length).toBeGreaterThan(10);
  }, 120000);

  it("ocr.scan-tools deskews, crops, and enhances scanned PDF", async () => {
    const store = new MemoryFileStore();
    const bytes = loadPhase2Fixture("ocr_skewed_noisy_vn_scan.pdf");
    const ref = await store.put("skewed.pdf", "application/pdf", bytes);

    const res = await ocrScanToolsPlugin.run(makeCtx(store), [ref], {
      autoDeskew: true,
      autoCrop: true,
      enhanceContrast: true,
      dpi: 150,
    });
    expectValidPdf(await store.getBytes(res.outputs[0]!));
  });
});
