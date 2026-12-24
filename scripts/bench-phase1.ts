import { createRequire } from "node:module";
import type * as PdfLibNs from "../packages/tools-pdf/node_modules/pdf-lib";
import { MemoryFileStore } from "../packages/core/src/file-store";
import { mergePdfPlugin } from "../packages/tools-pdf/src/merge";
import { splitPdfPlugin } from "../packages/tools-pdf/src/split";
import { watermarkPdfPlugin } from "../packages/tools-pdf/src/watermark";

const req = createRequire(new URL("../packages/tools-pdf/package.json", import.meta.url));
const { PDFDocument, StandardFonts, rgb } = req("pdf-lib") as typeof PdfLibNs;

async function makeSyntheticPdf(pageCount: number, label: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(`FILEdit Bench ${label} - Page ${i}/${pageCount}`, {
      x: 50,
      y: 780,
      size: 13,
      font,
      color: rgb(0.11, 0.098, 0.09),
    });
  }
  return doc.save();
}

function makeCtx(store: MemoryFileStore, signal?: AbortSignal) {
  return {
    signal: signal ?? new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

async function main() {
  const results: Array<{ name: string; measured: string; target: string; pass: boolean }> = [];
  console.log("=== FILEdit Phase 1 Performance & Memory Benchmark (KPI K5) ===\n");

  const pdf50a = await makeSyntheticPdf(50, "A");
  const pdf50b = await makeSyntheticPdf(50, "B");
  const pdf100 = await makeSyntheticPdf(100, "WM");
  const pdf300 = await makeSyntheticPdf(300, "SP");

  // Warm up V8 JIT
  {
    const s = new MemoryFileStore();
    const r1 = await s.put("w1.pdf", "application/pdf", pdf50a);
    const r2 = await s.put("w2.pdf", "application/pdf", pdf50b);
    await mergePdfPlugin.run(makeCtx(s), [r1, r2], {});
    await s.clear();
  }

  // 1. Merge 100 pages (<= 2000 ms)
  {
    const s = new MemoryFileStore();
    const r1 = await s.put("a.pdf", "application/pdf", pdf50a);
    const r2 = await s.put("b.pdf", "application/pdf", pdf50b);
    const t0 = performance.now();
    const res = await mergePdfPlugin.run(makeCtx(s), [r1, r2], {});
    const dt = performance.now() - t0;
    await s.clear();
    results.push({
      name: "pdf.merge (100 trang = 2×50p)",
      measured: `${dt.toFixed(1)} ms (${res.metadata?.pageCount}p)`,
      target: "<= 2000 ms",
      pass: dt <= 2000 && res.metadata?.pageCount === 100,
    });
  }

  // 2. Split 300 pages (<= 3000 ms)
  {
    const s = new MemoryFileStore();
    const r = await s.put("big300.pdf", "application/pdf", pdf300);
    const ranges = Array.from({ length: 10 }, (_, i) => `${i * 30 + 1}-${(i + 1) * 30}`).join("; ");
    const t0 = performance.now();
    const res = await splitPdfPlugin.run(makeCtx(s), [r], {
      mode: "range",
      ranges,
      blankThreshold: 0.9995,
      maxSizeMB: 10,
    });
    const dt = performance.now() - t0;
    await s.clear();
    results.push({
      name: "pdf.split (300 trang → 10 tệp)",
      measured: `${dt.toFixed(1)} ms (${res.outputs.length} tệp)`,
      target: "<= 3000 ms",
      pass: dt <= 3000 && res.outputs.length === 10,
    });
  }

  // 3. Watermark 100 pages (<= 3000 ms)
  {
    const s = new MemoryFileStore();
    const r = await s.put("wm100.pdf", "application/pdf", pdf100);
    const t0 = performance.now();
    const res = await watermarkPdfPlugin.run(makeCtx(s), [r], {
      mode: "text",
      text: "CONFIDENTIAL - {name} - {date}",
      fontSize: 32,
      color: "#D97757",
      opacity: 0.25,
      angle: 45,
      position: "center",
      imageScale: 0.35,
    });
    const dt = performance.now() - t0;
    await s.clear();
    results.push({
      name: "pdf.watermark (100 trang + {name}/{date})",
      measured: `${dt.toFixed(1)} ms (${res.metadata?.pageCount}p)`,
      target: "<= 3000 ms",
      pass: dt <= 3000 && res.metadata?.pageCount === 100,
    });
  }

  // 4. 20 iterations run + mid-flight AbortSignal cancel -> memory growth <= 10%
  {
    const s = new MemoryFileStore();
    // Steady-state warm-up so V8 old-space & sawtooth GC settle before leak delta check
    for (let i = 0; i < 30; i++) {
      const r1 = await s.put("a.pdf", "application/pdf", pdf50a);
      const r2 = await s.put("b.pdf", "application/pdf", pdf50b);
      if (i % 2 === 0) {
        await mergePdfPlugin.run(makeCtx(s), [r1, r2], {});
      } else {
        const ac = new AbortController();
        await mergePdfPlugin
          .run(
            {
              signal: ac.signal,
              progress: (ev) => {
                if (ev.percent >= 20) ac.abort();
              },
              log: () => {},
              files: s,
              locale: "vi",
            },
            [r1, r2],
            {}
          )
          .catch(() => {});
      }
      await s.clear();
    }
    const gc = (globalThis as unknown as { gc?: () => void }).gc;
    if (typeof gc !== "function") {
      throw new Error(
        "globalThis.gc is unavailable. Run bench with `node --expose-gc --import tsx scripts/bench-phase1.ts`."
      );
    }
    const settleHeap = async () => {
      await new Promise((r) => setTimeout(r, 80));
      gc();
      gc();
      return process.memoryUsage();
    };
    const mBefore = await settleHeap();
    const memBefore = mBefore.rss;
    const heapBefore = mBefore.heapUsed;

    for (let i = 0; i < 20; i++) {
      const r1 = await s.put("a.pdf", "application/pdf", pdf50a);
      const r2 = await s.put("b.pdf", "application/pdf", pdf50b);
      if (i % 2 === 0) {
        await mergePdfPlugin.run(makeCtx(s), [r1, r2], {});
      } else {
        const ac = new AbortController();
        const p = mergePdfPlugin.run(
          {
            signal: ac.signal,
            progress: (ev) => {
              if (ev.percent >= 20) ac.abort();
            },
            log: () => {},
            files: s,
            locale: "vi",
          },
          [r1, r2],
          {}
        );
        await p.catch(() => {});
      }
      await s.clear();
    }

    const mAfter = await settleHeap();
    const memAfter = mAfter.rss;
    const heapAfter = mAfter.heapUsed;
    const liveBefore = mBefore.heapUsed + mBefore.external;
    const liveAfter = mAfter.heapUsed + mAfter.external;
    const rssPct = ((memAfter - memBefore) / memBefore) * 100;
    const heapPct = ((heapAfter - heapBefore) / heapBefore) * 100;
    const livePct = ((liveAfter - liveBefore) / liveBefore) * 100;
    const extBeforeMB = mBefore.external / (1024 * 1024);
    const extAfterMB = mAfter.external / (1024 * 1024);
    const liveDeltaMB = (liveAfter - liveBefore) / (1024 * 1024);
    // Require Live (heapUsed + external), Heap, AND RSS all <= +10.00%
    const pass = livePct <= 10 && heapPct <= 10 && rssPct <= 10;
    results.push({
      name: "20x run + cancel giữa chừng (Live Heap+Ext / RSS)",
      measured: `Live ${livePct >= 0 ? "+" : ""}${livePct.toFixed(2)}% (${liveDeltaMB >= 0 ? "+" : ""}${liveDeltaMB.toFixed(1)} MB) | Heap ${heapPct >= 0 ? "+" : ""}${heapPct.toFixed(2)}% | Ext ${extBeforeMB.toFixed(1)}→${extAfterMB.toFixed(1)} MB | RSS ${rssPct >= 0 ? "+" : ""}${rssPct.toFixed(2)}%`,
      target: "<= +10.00% Live/Heap/RSS",
      pass,
    });
  }

  console.log("| Benchmark | Đo thật | Mục tiêu | Kết quả |");
  console.log("|---|---|---|---|");
  for (const r of results) {
    console.log(`| ${r.name} | ${r.measured} | ${r.target} | ${r.pass ? "PASS" : "FAIL"} |`);
  }

  if (results.some((r) => !r.pass)) {
    console.error("\nFAIL: One or more Phase 1 benchmarks exceeded budget.");
    process.exit(1);
  }
  console.log("\nPASS: All Phase 1 benchmarks within budget.");
}

void main();
