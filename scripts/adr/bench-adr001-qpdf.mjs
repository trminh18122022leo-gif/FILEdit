import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";

const req = createRequire(path.resolve("packages/tools-security/package.json"));
const wasmPath = req.resolve("@neslinesli93/qpdf-wasm/dist/qpdf.wasm");
const qpdfModule = await import(req.resolve("@neslinesli93/qpdf-wasm").replace(/\\/g, "/").replace(/^([A-Za-z]:)/, "file:///$1"));
const createQpdf = qpdfModule.default;

const fixturePath = path.resolve("tests/fixtures/sample_vietnamese_redact.pdf");
const inputBytes = new Uint8Array(fs.readFileSync(fixturePath));
const wasmBytes = fs.readFileSync(wasmPath);
const wasmGz = zlib.gzipSync(wasmBytes, { level: 9 });

const stats = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  return {
    min: Number(s[0].toFixed(2)),
    avg: Number((s.reduce((a, b) => a + b, 0) / s.length).toFixed(2)),
    p95: Number(s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(2)),
  };
};

const tInit0 = performance.now();
const qpdf = await createQpdf({ locateFile: () => wasmPath, noInitialRun: true, print: () => {}, printErr: () => {} });
const coldInitMs = Number((performance.now() - tInit0).toFixed(2));

const rssStart = process.memoryUsage().rss;
const encryptTimes = [];
const checkTimes = [];

for (let i = 0; i < 5; i++) {
  qpdf.FS.writeFile("/in.pdf", inputBytes);
  const t0 = performance.now();
  const encCode = qpdf.callMain([
    "--encrypt", "OpenPass!2026", "OwnerPass!2026", "256",
    "--print=none", "--modify=none", "--extract=n", "--", "/in.pdf", "/out.pdf"
  ]);
  encryptTimes.push(performance.now() - t0);
  if (encCode !== 0 && encCode !== 3) throw new Error(`encrypt failed: ${encCode}`);

  const t1 = performance.now();
  const chkCode = qpdf.callMain(["--password=OpenPass!2026", "--check", "/out.pdf"]);
  checkTimes.push(performance.now() - t1);
  if (chkCode !== 0 && chkCode !== 3) throw new Error(`check failed: ${chkCode}`);

  qpdf.FS.unlink("/in.pdf");
  qpdf.FS.unlink("/out.pdf");
}
const rssEnd = process.memoryUsage().rss;

console.log(JSON.stringify({
  host: { platform: os.platform(), arch: os.arch(), cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, totalRamGB: Number((os.totalmem() / 1e9).toFixed(1)), node: process.version },
  fixture: { name: "sample_vietnamese_redact.pdf", bytes: inputBytes.byteLength },
  wasm: { rawBytes: wasmBytes.byteLength, rawKB: Number((wasmBytes.byteLength / 1024).toFixed(1)), gzipBytes: wasmGz.byteLength, gzipKB: Number((wasmGz.byteLength / 1024).toFixed(1)) },
  coldInitMs,
  encryptMs: stats(encryptTimes),
  checkMs: stats(checkTimes),
  rssStartMB: Number((rssStart / (1024 * 1024)).toFixed(2)),
  rssEndMB: Number((rssEnd / (1024 * 1024)).toFixed(2)),
  rssDeltaMB: Number(((rssEnd - rssStart) / (1024 * 1024)).toFixed(2)),
}, null, 2));
