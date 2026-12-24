import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;
const OUT_PATH = path.resolve("docs/audit/lighthouse-phase1.json");

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Preview server did not respond at ${url}`);
}

async function main() {
  const preview = spawn(
    process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    ["--filter", "web", "preview", "--host", "127.0.0.1", "--port", String(PORT)],
    { stdio: "ignore", shell: process.platform === "win32" }
  );

  let browser;
  try {
    await waitForServer(URL);
    const debugPort = 9222;
    const candidates = [
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      path.join(process.env.LOCALAPPDATA || "", "ms-playwright", "chromium-1248", "chrome-win64", "chrome.exe"),
    ];
    const executablePath = candidates.find((p) => p && fs.existsSync(p));
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
      args: [`--remote-debugging-port=${debugPort}`, "--no-sandbox"],
    });

    const runnerResult = await lighthouse(URL, {
      port: debugPort,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
    });

    if (!runnerResult?.lhr) {
      throw new Error("Lighthouse returned empty report");
    }
    const lhr = runnerResult.lhr;

    // Independent PWA readiness check (Lighthouse 12+ removed legacy pwa category)
    const distDir = path.resolve("apps/web/dist");
    const manifestPath = path.join(distDir, "manifest.webmanifest");
    const swPath = path.join(distDir, "sw.js");
    const hasManifest = fs.existsSync(manifestPath);
    const hasSw = fs.existsSync(swPath);
    const manifest = hasManifest ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
    const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
    const has192 = icons.some((i) => i.sizes === "192x192");
    const has512 = icons.some((i) => i.sizes === "512x512");
    const hasMaskable = icons.some((i) => i.purpose === "maskable");
    const pwaChecks = [hasManifest, hasSw, has192, has512, hasMaskable, Boolean(manifest.start_url)];
    const pwaScore = Math.round((pwaChecks.filter(Boolean).length / pwaChecks.length) * 100);

    const requests = lhr.audits["network-requests"]?.details?.items ?? [];
    const externalReqs = requests.filter(
      (it) =>
        it.url &&
        !it.url.startsWith(URL) &&
        !it.url.startsWith("data:") &&
        !it.url.startsWith("blob:")
    );

    const scores = {
      performance: Math.round((lhr.categories.performance?.score ?? 0) * 100),
      accessibility: Math.round((lhr.categories.accessibility?.score ?? 0) * 100),
      bestPractices: Math.round((lhr.categories["best-practices"]?.score ?? 0) * 100),
      seo: Math.round((lhr.categories.seo?.score ?? 0) * 100),
      pwaReadiness: pwaScore,
      totalRequests: requests.length,
      externalRequests: externalReqs.length,
      metrics: {
        fcp: lhr.audits["first-contentful-paint"]?.displayValue,
        lcp: lhr.audits["largest-contentful-paint"]?.displayValue,
        cls: lhr.audits["cumulative-layout-shift"]?.displayValue,
        tbt: lhr.audits["total-blocking-time"]?.displayValue,
      },
    };

    fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
    fs.writeFileSync(OUT_PATH, JSON.stringify({ url: URL, measuredAt: new Date().toISOString(), scores, lhr }, null, 2));

    console.log("=== FILEdit Lighthouse Phase 1 (KPI K7) ===");
    console.log(JSON.stringify(scores, null, 2));

    if (scores.performance < 85 || scores.accessibility < 95 || scores.pwaReadiness < 90 || scores.externalRequests > 0) {
      console.error("FAIL: Lighthouse KPI K7 threshold not met.");
      process.exitCode = 1;
    } else {
      console.log("PASS: Lighthouse K7 meets all Phase 1 targets.");
    }
  } finally {
    await browser?.close();
    if (preview.pid) {
      if (process.platform === "win32") {
        spawn("taskkill", ["/pid", String(preview.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        preview.kill("SIGTERM");
      }
    }
  }
}

void main();
