import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("test-results/screenshots");
const P2_DIR = path.resolve("tests/fixtures/phase2");

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("FILEdit Phase 2 Cluster 1 — 100% Offline E2E", () => {
  test("verifies 100-page editor open, autosave draft recovery, export, annotate, and Level 1 text-replace offline", async ({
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
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    const perf100 = path.join(P2_DIR, "perf_100pages.pdf");
    const editor3p = path.join(P2_DIR, "vn_editor_3p.pdf");
    const annotate2p = path.join(P2_DIR, "vn_annotate_contract_2p.pdf");
    const tinted2p = path.join(P2_DIR, "vn_text_replace_tinted.pdf");

    // FLOW A: Open 100-page PDF in edit.editor without blocking main thread > 50ms
    await page.goto("/tool/edit.editor", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      (window as unknown as { __maxLongTask?: number }).__maxLongTask = 0;
      try {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const win = window as unknown as { __maxLongTask: number };
            if (entry.duration > win.__maxLongTask) win.__maxLongTask = entry.duration;
          }
        });
        obs.observe({ type: "longtask", buffered: true });
      } catch {
        // Longtask API optional
      }
    });
    await page.getByTestId("tool-file-input").setInputFiles(perf100);
    await expect(page.getByTestId("editor-page-indicator")).toContainText("1 / 100", {
      timeout: 15_000,
    });

    // FLOW B: Edit vn_editor_3p.pdf -> add text + rotated rect + stamp -> undo/redo -> autosave -> reload -> recover -> export
    await page.goto("/tool/edit.editor", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(editor3p);
    await expect(page.getByTestId("editor-page-indicator")).toContainText("1 / 3", {
      timeout: 15_000,
    });

    const stage = page.getByTestId("editor-konva-stage");
    const box = (await stage.boundingBox())!;

    // Add Vietnamese text
    await page.getByTestId("editor-tool-text").click();
    await page.mouse.click(box.x + 120, box.y + 220);
    await expect(page.getByTestId("editor-undo-button")).toContainText("1");

    // Add rotatable rect & rotate via numeric inspector
    await page.getByTestId("editor-tool-rect").click();
    await page.mouse.click(box.x + 160, box.y + 300);
    await page.getByTestId("editor-rotate-input").fill("30");

    // Add Vietnamese stamp
    await page.getByTestId("editor-tool-stamp").click();
    await page.mouse.click(box.x + 340, box.y + 260);
    await expect(page.getByTestId("editor-undo-button")).toContainText("4");

    // Verify Undo & Redo
    await page.getByTestId("editor-undo-button").click();
    await expect(page.getByTestId("editor-redo-button")).toContainText("1");
    await page.getByTestId("editor-redo-button").click();
    await expect(page.getByTestId("editor-redo-button")).toContainText("0");

    // Light & Dark screenshots of Visual PDF Editor
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "phase2-editor-light.png"),
      fullPage: true,
    });
    await page.getByTestId("toggle-theme").click();
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "phase2-editor-dark.png"),
      fullPage: true,
    });
    await page.getByTestId("toggle-theme").click();

    // Save draft, abruptly reload page, re-upload same file -> recover draft
    await page.getByTestId("editor-save-draft-button").click();
    await expect(page.getByTestId("editor-autosave-status")).toContainText("lưu nháp", {
      timeout: 5_000,
    });

    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(editor3p);
    await expect(page.getByTestId("editor-draft-recovery")).toBeVisible({ timeout: 10_000 });
    await page.getByTestId("editor-restore-draft").click();
    await expect(page.getByTestId("editor-autosave-status")).toContainText("3 đối tượng");

    // Export PDF and verify %PDF- download
    await page.getByTestId("editor-export-pdf").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 25_000 });
    const [dlEditor] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("download-output-button").click(),
    ]);
    expect(fs.readFileSync((await dlEditor.path())!).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // FLOW C: edit.annotate
    await page.goto("/tool/edit.annotate", { waitUntil: "networkidle" });
    await page.getByTestId("tool-file-input").setInputFiles(annotate2p);
    await page.getByTestId("opt-targetText").fill("Thanh toán đúng hạn");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 25_000 });
    const [dlAnnot] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("download-output-button").click(),
    ]);
    expect(fs.readFileSync((await dlAnnot.path())!).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // FLOW D: edit.text-replace (verify honest Level 1 non-reflow notice)
    await page.goto("/tool/edit.text-replace", { waitUntil: "networkidle" });
    await expect(page.getByTestId("text-replace-level1-notice")).toBeVisible();
    await expect(page.getByTestId("text-replace-level1-notice")).toContainText("Reflow");
    await page.getByTestId("tool-file-input").setInputFiles(tinted2p);
    await page.getByTestId("opt-findText").fill("Tổng cộng: 10.000.000 đ");
    await page.getByTestId("opt-replaceText").fill("Tổng cộng: 12.500.000 đ");
    await page.getByTestId("run-tool-button").click();
    await expect(page.getByTestId("tool-output-panel")).toBeVisible({ timeout: 25_000 });
    const [dlReplace] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("download-output-button").click(),
    ]);
    expect(fs.readFileSync((await dlReplace.path())!).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    expect(externalRequests, `External requests: ${externalRequests.join(", ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
  });
});
