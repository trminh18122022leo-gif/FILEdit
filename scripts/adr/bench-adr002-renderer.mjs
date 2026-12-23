import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";

const benchDir = path.join(os.tmpdir(), "filedit-adr-bench");
const req = createRequire(path.join(benchDir, "package.json"));
const pdfPath = path.resolve("tests/fixtures/sample_vietnamese_redact.pdf");
const pdfBytes = new Uint8Array(fs.readFileSync(pdfPath));

const gzipSize = (filePath) => {
  const buf = fs.readFileSync(filePath);
  return {
    rawKB: Number((buf.length / 1024).toFixed(1)),
    gzipKB: Number((zlib.gzipSync(buf, { level: 9 }).length / 1024).toFixed(1)),
  };
};

// 1. Measure pdfjs-dist (read directly to bypass strict package exports)
const pdfjsDir = path.join(benchDir, "node_modules", "pdfjs-dist");
const pdfjsPkg = JSON.parse(fs.readFileSync(path.join(pdfjsDir, "package.json"), "utf8"));
const pdfjsMain = path.join(pdfjsDir, "legacy/build/pdf.mjs");
const pdfjsWorker = path.join(pdfjsDir, "legacy/build/pdf.worker.mjs");
const pdfjsSizes = {
  main: gzipSize(pdfjsMain),
  worker: gzipSize(pdfjsWorker),
};

const pdfjsUrl = "file:///" + pdfjsMain.replace(/\\/g, "/");
const pdfjs = await import(pdfjsUrl);
const t0 = performance.now();
const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice(), disableFontFace: true, useSystemFonts: false });
const pdfDoc = await loadingTask.promise;
const page1 = await pdfDoc.getPage(1);
const vp = page1.getViewport({ scale: 1 });
const textContent = await page1.getTextContent();
const pdfjsLoadAndExtractMs = Number((performance.now() - t0).toFixed(2));
const vnItem = textContent.items.find((it) => typeof it.str === "string" && it.str.includes("ặ"));
const cccdItem = textContent.items.find((it) => typeof it.str === "string" && it.str.includes("001099000123"));
await loadingTask.destroy();

// 2. Measure @embedpdf/pdfium (read directly to bypass strict package exports)
const pdfiumDir = path.join(benchDir, "node_modules", "@embedpdf", "pdfium");
const pdfiumPkg = JSON.parse(fs.readFileSync(path.join(pdfiumDir, "package.json"), "utf8"));
const findWasm = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      const hit = findWasm(full);
      if (hit) return hit;
    } else if (e.name.endsWith(".wasm")) return full;
  }
  return null;
};
const pdfiumWasmPath = findWasm(pdfiumDir);
const pdfiumSizes = pdfiumWasmPath ? gzipSize(pdfiumWasmPath) : null;

let pdfiumResult = { note: "WASM binary measured; API init attempted" };
try {
  const entry = req.resolve("@embedpdf/pdfium");
  const entryUrl = "file:///" + entry.replace(/\\/g, "/");
  const pdfiumMod = await import(entryUrl);
  const t1 = performance.now();
  const initFn = pdfiumMod.init ?? pdfiumMod.default;
  if (typeof initFn === "function" && pdfiumWasmPath) {
    const wasmBin = fs.readFileSync(pdfiumWasmPath);
    const inst = await initFn({ wasmBinary: wasmBin.buffer.slice(wasmBin.byteOffset, wasmBin.byteOffset + wasmBin.byteLength) });
    pdfiumResult = {
      initMs: Number((performance.now() - t1).toFixed(2)),
      exportedMethods: Object.keys(inst).slice(0, 12),
    };
  }
} catch (err) {
  pdfiumResult = { error: String(err) };
}

console.log(JSON.stringify({
  pdfjs: {
    version: pdfjsPkg.version,
    license: pdfjsPkg.license,
    sizes: pdfjsSizes,
    page1SizePt: { width: vp.width, height: vp.height },
    firstPageLoadAndTextMs: pdfjsLoadAndExtractMs,
    textItemsCount: textContent.items.length,
    vnSampleItem: vnItem ? { str: vnItem.str, transform: vnItem.transform, width: vnItem.width, height: vnItem.height } : null,
    cccdSampleItem: cccdItem ? { str: cccdItem.str, transform: cccdItem.transform, width: cccdItem.width, height: cccdItem.height } : null,
  },
  pdfium: {
    version: pdfiumPkg.version,
    license: pdfiumPkg.license,
    wasmFile: pdfiumWasmPath ? path.relative(pdfiumDir, pdfiumWasmPath) : null,
    wasmSize: pdfiumSizes,
    probe: pdfiumResult,
  },
}, null, 2));
