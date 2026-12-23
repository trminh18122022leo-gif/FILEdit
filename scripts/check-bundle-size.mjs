import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const LIMIT_BYTES = 250 * 1024; // 250 KB gzip (KPI K6)
const distDir = path.resolve("apps/web/dist");
const htmlPath = path.join(distDir, "index.html");

if (!fs.existsSync(htmlPath)) {
  console.error("ERROR: apps/web/dist/index.html not found. Run `pnpm --filter @filedit/web build` first.");
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, "utf8");
const scriptMatches = [...html.matchAll(/<script[^>]+src=["']([^"']+\.js)["'][^>]*>/gi)];
const preloadMatches = [...html.matchAll(/<link[^>]+rel=["']modulepreload["'][^>]+href=["']([^"']+\.js)["'][^>]*>/gi)];

const initialFiles = new Set();
for (const m of [...scriptMatches, ...preloadMatches]) {
  const clean = m[1].replace(/^\//, "");
  initialFiles.add(clean);
}

let totalRaw = 0;
let totalGzip = 0;

console.log("=== Initial Homepage JS Bundle Size (KPI K6: <= 250 KB gzip) ===");
for (const rel of initialFiles) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full)) {
    console.warn(`  WARN missing referenced asset: ${rel}`);
    continue;
  }
  const buf = fs.readFileSync(full);
  const gz = zlib.gzipSync(buf, { level: 9 });
  totalRaw += buf.length;
  totalGzip += gz.length;
  console.log(
    `  ${rel.padEnd(42)} raw=${(buf.length / 1024).toFixed(2).padStart(7)} KB  gzip=${(gz.length / 1024).toFixed(2).padStart(7)} KB`
  );
}

const totalGzipKB = (totalGzip / 1024).toFixed(2);
console.log("-----------------------------------------------------------------");
console.log(
  `  TOTAL INITIAL JS                           raw=${(totalRaw / 1024).toFixed(2).padStart(7)} KB  gzip=${totalGzipKB.padStart(7)} KB`
);

if (totalGzip > LIMIT_BYTES) {
  console.error(`\nFAIL: Initial homepage JS gzip (${totalGzipKB} KB) exceeds limit 250.00 KB!`);
  process.exit(1);
}

console.log(`\nPASS: Initial homepage JS gzip (${totalGzipKB} KB) is within 250.00 KB limit.`);
