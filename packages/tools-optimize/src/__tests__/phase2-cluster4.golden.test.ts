import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectLinearizedPdf,
  expectValidPdf,
  loadPhase2Fixture,
} from "@filedit/testkit";
import { compressPdfPlugin } from "../compress";
import { linearizePdfPlugin } from "../linearize";
import { spaceAuditPdfPlugin } from "../space-audit";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("Phase 2 Cluster 4 — Smart Compress (K5), Space Audit & Linearize", () => {
  it("optimize.compress saves >= 50% (Extreme), >= 20% (Recommended), and respects targetSizeMB", async () => {
    const store = new MemoryFileStore();
    const input = loadPhase2Fixture("heavy_scan_for_compress.pdf");
    const ref = await store.put("heavy.pdf", "application/pdf", input);

    const t0 = performance.now();
    const extRes = await compressPdfPlugin.run(makeCtx(store), [ref], {
      level: "extreme",
      targetSizeMB: 0,
    });
    const extBytes = await store.getBytes(extRes.outputs[0]!);
    const extMs = performance.now() - t0;
    const extRatio = 1 - extBytes.byteLength / input.byteLength;
    expectValidPdf(extBytes);
    console.info(
      `[K5 COMPRESS EXTREME] ${(input.byteLength / 1048576).toFixed(2)} MB -> ${(extBytes.byteLength / 1048576).toFixed(2)} MB (-${(extRatio * 100).toFixed(1)}%) in ${extMs.toFixed(0)} ms`
    );
    expect(extRatio).toBeGreaterThanOrEqual(0.5);

    const recRes = await compressPdfPlugin.run(makeCtx(store), [ref], {
      level: "recommended",
      targetSizeMB: 0,
    });
    const recBytes = await store.getBytes(recRes.outputs[0]!);
    const recRatio = 1 - recBytes.byteLength / input.byteLength;
    expectValidPdf(recBytes);
    console.info(
      `[K5 COMPRESS RECOMMENDED] ${(input.byteLength / 1048576).toFixed(2)} MB -> ${(recBytes.byteLength / 1048576).toFixed(2)} MB (-${(recRatio * 100).toFixed(1)}%)`
    );
    expect(recRatio).toBeGreaterThanOrEqual(0.2);

    const tgtRes = await compressPdfPlugin.run(makeCtx(store), [ref], {
      level: "recommended",
      targetSizeMB: 1.0,
    });
    const tgtBytes = await store.getBytes(tgtRes.outputs[0]!);
    expectValidPdf(tgtBytes);
    console.info(`[K5 COMPRESS TARGET 1MB] actual=${(tgtBytes.byteLength / 1048576).toFixed(2)} MB`);
    expect(tgtBytes.byteLength).toBeLessThanOrEqual(1.05 * 1024 * 1024);
  }, 60000);

  it("optimize.space-audit categorizes PDF bytes and supports unembedUnusedFonts", async () => {
    const store = new MemoryFileStore();
    const input = loadPhase2Fixture("heavy_scan_for_compress.pdf");
    const ref = await store.put("heavy.pdf", "application/pdf", input);
    const res = await spaceAuditPdfPlugin.run(makeCtx(store), [ref], { unembedUnusedFonts: true });
    expectValidPdf(await store.getBytes(res.outputs[0]!));
    const breakdown = (res.metadata as Record<string, unknown>)?.breakdown as Array<{ category: string; percent: number }>;
    expect(Array.isArray(breakdown)).toBe(true);
    expect(breakdown.find((b) => b.category === "images")?.percent ?? 0).toBeGreaterThan(50);
  });

  it("optimize.linearize produces Fast Web View PDF verified by qpdf", async () => {
    const store = new MemoryFileStore();
    const input = loadPhase2Fixture("vn_table_and_blocks.pdf");
    const ref = await store.put("doc.pdf", "application/pdf", input);
    const res = await linearizePdfPlugin.run(makeCtx(store), [ref], {});
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    expectLinearizedPdf(outBytes);
  });
});
