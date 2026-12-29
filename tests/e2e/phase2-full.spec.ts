import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("test-results/screenshots");
const P2_DIR = path.resolve("tests/fixtures/phase2");

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("FILEdit Phase 2 Full — 100% Offline E2E (Clusters 2–5)", () => {
  test("verifies Advanced Reader (Liquid/Presentation), Space Audit chart, CompareSlider, Smart Redact, and img.compress offline", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const externalRequests: string[] = [];
    const consoleErrors: string[] = [];

    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (
        url.startsWith("http://127.0.0.1:4173") ||
        url.startsWith("http://localhost:4173") ||
        url.startsWith("data:") ||
        url.startsWith("blob:")
      ) {
        return route.continue();
      }
      externalRequests.push(url);
      return route.abort();
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        // Benign Tesseract v7 WASM notices when loading tessdata 4.0.0_best_int (vie/eng)
        if (
          text === "Warning: Parameter not found: language_model_ngram_on" ||
          text === "Warning: Parameter not found: classify_misfit_junk_penalty"
        ) {
          return;
        }
        consoleErrors.push(text);
      }
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    const doc1 = path.join(P2_DIR, "compare_doc_v1.pdf");
    const doc2 = path.join(P2_DIR, "compare_doc_v2.pdf");
    const heavyPdf = path.join(P2_DIR, "heavy_scan_for_compress.pdf");
    const kycPdf = path.join(P2_DIR, "smart_redact_benchmark.pdf");
    const imgJpg = path.join(P2_DIR, "img_photo_landscape.jpg");

    // 1. Advanced Reader (Liquid Mode + Presentation Mode) + Light/Dark screenshots
    await page.goto("/tool/pdf.copy-content", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(doc1);
    await page.getByTestId("open-reader-btn").click();
    await expect(page.getByTestId("pdf-reader-modal")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("reader-mode-liquid").click();
    await expect(page.getByTestId("liquid-mode-content")).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase2-reader-liquid-light.png") });
    await page.getByTestId("reader-mode-presentation").click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase2-reader-presentation-dark.png") });
    await page.getByTestId("reader-close-btn").click();

    // 2. optimize.space-audit chart Light/Dark screenshots
    await page.goto("/tool/optimize.space-audit", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(heavyPdf);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("space-audit-chart")).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase2-space-audit-light.png"), fullPage: true });
    await page.getByTestId("toggle-theme").click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase2-space-audit-dark.png"), fullPage: true });
    await page.getByTestId("toggle-theme").click();

    // 3. security.smart-redact verifies transparent upfront PRO badge (Rule 10), then run free security.redact
    await page.goto("/tool/security.smart-redact", { waitUntil: "networkidle" });
    await expect(page.getByText("Công cụ này thuộc gói PRO")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("run-tool-button")).toBeDisabled();

    await page.goto("/tool/security.redact", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(kycPdf);
    await page.getByTestId("opt-keywords").fill("001099000123");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 30_000 });

    // 4. pdf.compare 60fps CompareSlider Light/Dark screenshots
    await page.goto("/tool/pdf.compare", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles([doc1, doc2]);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("compare-slider")).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase2-compare-slider-light.png"), fullPage: true });
    await page.getByTestId("toggle-theme").click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase2-compare-slider-dark.png"), fullPage: true });
    await page.getByTestId("toggle-theme").click();

    // 5. img.compress CompareSlider offline
    await page.goto("/tool/img.compress", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(imgJpg);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("compare-slider")).toBeVisible({ timeout: 25_000 });

    // 6. ocr.searchable 100% offline in Chromium (P0-P2-03 — ZERO cdn.jsdelivr.net requests)
    const ocrScan = path.join(P2_DIR, "ocr_clean_vn_scan.pdf");
    await page.goto("/tool/ocr.searchable", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(ocrScan);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 60_000 });
    const [dlOcr] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("download-output-button").click(),
    ]);
    expect(fs.readFileSync((await dlOcr.path())!).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    expect(externalRequests, `External requests: ${externalRequests.join(", ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
  });
});
