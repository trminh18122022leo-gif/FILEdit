import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("test-results/screenshots");
const FIXTURES_DIR = path.resolve("tests/fixtures");
const P1_DIR = path.resolve("tests/fixtures/phase1");

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("FILEdit Phase 1 — 100% Offline E2E (12 Flows)", () => {
  test("blocks 100% external requests, verifies 12 offline tool/UI flows with 0 console errors", async ({
    page,
  }) => {
    test.setTimeout(150_000);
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
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    const vnFixture = path.join(FIXTURES_DIR, "sample_vietnamese_redact.pdf");
    const scanFixture = path.join(FIXTURES_DIR, "sample_scanned_skewed.pdf");
    const corruptedFixture = path.join(FIXTURES_DIR, "sample_corrupted_xref.pdf");
    const bm6pFixture = path.join(P1_DIR, "vn_bookmarked_6p.pdf");
    const xpsFixture = path.join(P1_DIR, "sample_vietnamese.xps");
    const mdFixture = path.join(P1_DIR, "sample_vietnamese.md");

    // FLOW 1: Homepage Light/Dark + COOP/COEP + Ctrl+K search + /dev/font-check
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId("privacy-status-bar")).toContainText(
      "Chế độ Cục bộ • Tệp không rời khỏi máy"
    );
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase1-home-light.png"), fullPage: true });
    const headersResp = await page.request.get("/");
    expect(headersResp.headers()["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headersResp.headers()["cross-origin-embedder-policy"]).toBe("require-corp");

    await page.getByTestId("toggle-theme").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase1-home-dark.png"), fullPage: true });

    await page.keyboard.press("Control+k");
    const palette = page.getByTestId("command-palette");
    await expect(palette).toBeVisible();
    await page.getByTestId("command-palette-input").fill("muc luc");
    await expect(palette).toContainText("Dấu trang & Mục lục");
    await page.keyboard.press("Escape");

    await page.getByTestId("toggle-theme").click();
    await page.goto("/dev/font-check", { waitUntil: "networkidle" });
    await expect(page.getByTestId("font-check-sample").first()).toContainText(
      "Tiếng Việt: ặ ữ ỳ ẵ Đ đ"
    );
    await expect(page.getByTestId("external-font-links")).toContainText("0");

    // FLOW 2: pdf.merge (6 files -> upfront PRO gate -> reduce to 2 -> merge)
    await page.goto("/tool/pdf.merge", { waitUntil: "networkidle" });
    await page
      .getByTestId("tool-file-input")
      .setInputFiles([vnFixture, vnFixture, vnFixture, vnFixture, vnFixture, scanFixture]);
    await expect(page.getByTestId("license-gate-banner")).toBeVisible();
    await expect(page.getByTestId("license-gate-banner")).toContainText("PRO");
    await expect(page.getByTestId("run-tool-button")).toBeDisabled();
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: "Xóa tệp" }).first().click();
    }
    await expect(page.getByTestId("run-tool-button")).toBeEnabled();
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("tool-output-panel")).toContainText("4 trang");

    // FLOW 3: "Tiếp tục với..." -> pdf.watermark offline
    await page.getByTestId("continue-to-pdf.watermark").click();
    await expect(page).toHaveURL(/\/tool\/pdf\.watermark$/);
    await page.getByTestId("opt-text").fill("BẢN MẪU {name}");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });

    // FLOW 4: pdf.split (range mode -> multiple outputs)
    await page.goto("/tool/pdf.split", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(bm6pFixture);
    await page.getByTestId("opt-mode").selectOption("range");
    await page.getByTestId("opt-ranges").fill("1-2; 3-6");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("download-output-button")).toHaveCount(2);

    // FLOW 5: Chained pdf.merge -> pdf.page-numbers (La Mã) -> download (P2-P1-04)
    await page.goto("/tool/pdf.merge", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles([vnFixture, scanFixture]);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("continue-to-pdf.page-numbers").click();
    await expect(page).toHaveURL(/\/tool\/pdf\.page-numbers$/);
    await page.getByTestId("opt-style").selectOption("roman-upper");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    const [dlRoman] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("download-output-button").click(),
    ]);
    expect(fs.readFileSync((await dlRoman.path())!).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // FLOW 6: pdf.bookmarks (Unicode + clickable TOC)
    await page.goto("/tool/pdf.bookmarks", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(bm6pFixture);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("tool-output-panel")).toContainText("Mục lục");

    // FLOW 7: convert.md2pdf (Vietnamese markdown + table + code block)
    await page.goto("/tool/convert.md2pdf", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(mdFixture);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });

    // FLOW 8: convert.xps2pdf (real .xps fixture -> valid %PDF-)
    await page.goto("/tool/convert.xps2pdf", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(xpsFixture);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    const [dlXps] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("download-output-button").click(),
    ]);
    expect(fs.readFileSync((await dlXps.path())!).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // FLOW 9: security.protect (save preset & verify ZERO password leak in localStorage) -> security.unlock
    await page.goto("/tool/security.protect", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(vnFixture);
    await page.getByTestId("opt-userPassword").fill("OfflineTest!2026");
    await page.getByTestId("save-default-preset-button").click();
    const leakedEntries = await page.evaluate(() => {
      const hits: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i) ?? "";
        const v = window.localStorage.getItem(k) ?? "";
        if (/OfflineTest!2026|userPassword|ownerPassword|wifiPassword/i.test(v)) {
          hits.push(`${k}: ${v}`);
        }
      }
      return hits;
    });
    expect(leakedEntries, `Plaintext password leaked in localStorage: ${leakedEntries.join("; ")}`).toEqual([]);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 25_000 });
    await page.getByTestId("continue-to-security.unlock").click();
    await expect(page).toHaveURL(/\/tool\/security\.unlock$/);
    await page.getByTestId("opt-password").fill("OfflineTest!2026");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 25_000 });

    // FLOW 10: optimize.repair on sample_corrupted_xref.pdf
    await page.goto("/tool/optimize.repair", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(corruptedFixture);
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 25_000 });
    await expect(page.getByTestId("tool-output-panel")).toContainText("3 trang");

    // FLOW 11: zero-input tools (pdf.qr-code & security.password-gen)
    await page.goto("/tool/pdf.qr-code", { waitUntil: "networkidle" });
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });

    await page.goto("/tool/security.password-gen", { waitUntil: "networkidle" });
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 15_000 });

    // FLOW 12: Pricing page (2 plans x 3 cycles, zero fake buy button) + History Drawer clear
    await page.getByTestId("open-pricing-button").click();
    await expect(page.getByTestId("pricing-view")).toBeVisible();
    await expect(page.getByTestId("pricing-view")).toContainText("349.000 đ");
    await page.getByTestId("cycle-1m").click();
    await expect(page.getByTestId("pricing-view")).toContainText("49.000 đ");
    await page.getByTestId("cycle-3m").click();
    await expect(page.getByTestId("pricing-view")).toContainText("129.000 đ");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "phase1-pricing.png"), fullPage: true });

    await page.getByTestId("open-history-button").click();
    await expect(page.getByTestId("history-drawer")).toBeVisible();
    await expect(page.getByTestId("clear-history-button")).toBeVisible();
    await page.getByTestId("clear-history-button").click();
    await expect(page.getByTestId("history-empty-state")).toBeVisible();

    expect(externalRequests, `External requests blocked: ${externalRequests.join(", ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
  });
});
