import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const benchDir = path.join(os.tmpdir(), "filedit-adr-bench");
const cacheDir = path.join(os.tmpdir(), "filedit-adr005-cache");
fs.mkdirSync(cacheDir, { recursive: true });
const req = createRequire(path.join(benchDir, "package.json"));
const tessUrl = "file:///" + req.resolve("tesseract.js").replace(/\\/g, "/");
const { createWorker } = await import(tessUrl);
const tessPkg = JSON.parse(fs.readFileSync(req.resolve("tesseract.js/package.json"), "utf8"));

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function cer(ref, hyp) {
  const r = ref.replace(/\s+/g, " ").trim();
  const h = hyp.replace(/\s+/g, " ").trim();
  if (!r.length) return 0;
  return Number(((levenshtein(r, h) / r.length) * 100).toFixed(2));
}

// Rasterize sample_scanned_skewed.pdf and sample_vietnamese_redact.pdf page 1 via pdftoppm if available
const skewedPng = path.join(cacheDir, "skewed_p1");
const vnPng = path.join(cacheDir, "vn_p1");
execFileSync("pdftoppm", ["-png", "-r", "150", "-singlefile", path.resolve("tests/fixtures/sample_scanned_skewed.pdf"), skewedPng]);
execFileSync("pdftoppm", ["-png", "-r", "200", "-f", "1", "-l", "1", "-singlefile", path.resolve("tests/fixtures/sample_vietnamese_redact.pdf"), vnPng]);

const rssStart = process.memoryUsage().rss;
const tInit0 = performance.now();
const worker = await createWorker(["vie", "eng"], 1, {
  cachePath: cacheDir,
  logger: () => {},
});
const initAndDownloadMs = Number((performance.now() - tInit0).toFixed(2));

// Measure cached traineddata sizes
const langSizes = {};
for (const f of fs.readdirSync(cacheDir)) {
  if (f.endsWith(".traineddata") || f.endsWith(".traineddata.gz")) {
    langSizes[f] = Number((fs.statSync(path.join(cacheDir, f)).size / (1024 * 1024)).toFixed(2));
  }
}

// Test 1: skewed scan PDF page
const t1 = performance.now();
const resSkewed = await worker.recognize(`${skewedPng}.png`);
const skewedMs = Number((performance.now() - t1).toFixed(2));
const skewedRef = "FILEDIT SCAN TEST - CCCD: 001099000123";

// Test 2: clean Vietnamese page (from sample_vietnamese_redact.pdf page 1)
const t2 = performance.now();
const resVn = await worker.recognize(`${vnPng}.png`);
const vnMs = Number((performance.now() - t2).toFixed(2));
const vnRef = [
  "Tài liệu kiểm thử FILEdit - Trang 1",
  "Kiểm tra dấu tiếng Việt: ặ ữ ỳ ẵ Đ đ ế ộ ử",
  "Họ tên mẫu: NGUYỄN VĂN A (Dữ liệu giả lập)",
  "Số CCCD giả: 001099000123",
  "Số điện thoại giả: 0901234567",
  "Số tài khoản giả: 19030000111222",
].join(" ");

const rssPeak = process.memoryUsage().rss;
await worker.terminate();

console.log(JSON.stringify({
  tesseractJsVersion: tessPkg.version,
  license: tessPkg.license,
  traineddataMB: langSizes,
  initAndLoadMs: initAndDownloadMs,
  rssStartMB: Number((rssStart / (1024 * 1024)).toFixed(2)),
  rssEndMB: Number((rssPeak / (1024 * 1024)).toFixed(2)),
  skewedScan: {
    durationMs: skewedMs,
    confidence: resSkewed.data.confidence,
    expected: skewedRef,
    recognized: resSkewed.data.text.replace(/\s+/g, " ").trim(),
    cerPercent: cer(skewedRef, resSkewed.data.text),
  },
  cleanVietnamese: {
    durationMs: vnMs,
    confidence: resVn.data.confidence,
    expected: vnRef,
    recognized: resVn.data.text.replace(/\s+/g, " ").trim(),
    cerPercent: cer(vnRef, resVn.data.text),
  },
}, null, 2));
