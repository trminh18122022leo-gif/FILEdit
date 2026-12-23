import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("docs/audit/screenshots");
const FIXTURES_DIR = path.resolve("tests/fixtures");

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("FILEdit Phase 0 — 100% Offline E2E & Visual Verification", () => {
  test("blocks 100% external requests, captures 4 screenshots, and runs all 3 vertical tools offline", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    const consoleErrors: string[] = [];

    // Abort every non-localhost request to guarantee 100% offline operation (Rule 3)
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

    // 1. Homepage Light Mode
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId("privacy-status-bar")).toContainText(
      "Chế độ Cục bộ • Tệp không rời khỏi máy"
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-light.png"),
      fullPage: true,
    });

    // Verify COOP/COEP headers on served app
    const headersResp = await page.request.get("/");
    expect(headersResp.headers()["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headersResp.headers()["cross-origin-embedder-policy"]).toBe("require-corp");

    // 2. Homepage Dark Mode
    await page.getByTestId("toggle-theme").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-dark.png"),
      fullPage: true,
    });

    // 3. Command Palette (Ctrl+K) with Vietnamese diacritic-free search
    await page.keyboard.press("Control+k");
    const palette = page.getByTestId("command-palette");
    await expect(palette).toBeVisible();
    await page.getByTestId("command-palette-input").fill("ghep pdf");
    await expect(palette).toContainText("Ghép PDF");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "command-palette.png"),
      fullPage: false,
    });
    await page.keyboard.press("Escape");
    await expect(palette).not.toBeVisible();

    // Switch back to Light for font-check page
    await page.getByTestId("toggle-theme").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // 4. /dev/font-check route
    await page.goto("/dev/font-check", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId("font-check-sample").first()).toContainText(
      "Tiếng Việt: ặ ữ ỳ ẵ Đ đ"
    );
    await expect(page.getByTestId("external-font-links")).toContainText("0");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "font-check.png"),
      fullPage: true,
    });

    // 5. E2E Tool 1: pdf.merge offline in Web Worker + upfront LicenseManager maxFreeBatch (5)
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByTestId("open-tool-pdf.merge").click();
    const vnFixture = path.join(FIXTURES_DIR, "sample_vietnamese_redact.pdf");
    const scanFixture = path.join(FIXTURES_DIR, "sample_scanned_skewed.pdf");
    // Drop 6 files -> Free tier limit (5) must show upfront PRO banner and disable Run button
    await page
      .getByTestId("tool-file-input")
      .setInputFiles([vnFixture, vnFixture, vnFixture, vnFixture, vnFixture, scanFixture]);
    await expect(page.getByTestId("license-gate-banner")).toBeVisible();
    await expect(page.getByTestId("license-gate-banner")).toContainText("PRO");
    await expect(page.getByTestId("run-tool-button")).toBeDisabled();

    // Remove extra files down to 2 -> Run button enabled & executes cleanly
    await page.getByRole("button", { name: "Xóa tệp" }).first().click();
    await page.getByRole("button", { name: "Xóa tệp" }).first().click();
    await page.getByRole("button", { name: "Xóa tệp" }).first().click();
    await page.getByRole("button", { name: "Xóa tệp" }).first().click();
    await expect(page.getByTestId("license-gate-banner")).not.toBeVisible();
    await expect(page.getByTestId("run-tool-button")).toBeEnabled();
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("tool-output-panel")).toContainText("4 trang");

    // 6. E2E Handoff "Tiếp tục với..." -> pdf.rotate offline
    await page.getByTestId("continue-to-pdf.rotate").click();
    await expect(page).toHaveURL(/\/tool\/pdf\.rotate$/);
    await page.getByTestId("opt-angle").selectOption("90");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("tool-output-panel")).toContainText("90°");

    // 7. E2E Tool 3: security.protect AES-256 via qpdf-wasm offline
    await page.getByTestId("continue-to-security.protect").click();
    await expect(page).toHaveURL(/\/tool\/security\.protect$/);
    await page.getByTestId("opt-userPassword").fill("OfflineTest!2026");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 25_000 });
    await expect(page.getByTestId("tool-output-panel")).toContainText("AES-256");

    // Verify downloaded PDF has real %PDF- magic bytes
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("download-output-button").click(),
    ]);
    const dlPath = await download.path();
    expect(dlPath).toBeTruthy();
    const head = fs.readFileSync(dlPath!).subarray(0, 5).toString("ascii");
    expect(head).toBe("%PDF-");

    // Final hard assertions: zero external requests & zero console errors
    expect(externalRequests, `External requests blocked: ${externalRequests.join(", ")}`).toEqual(
      []
    );
    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
  });
});
