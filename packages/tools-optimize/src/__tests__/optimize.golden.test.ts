import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectValidPdf,
  getPdfJson,
  loadFixture,
  loadPhase1Fixture,
  renderPdfPageViaPdftoppm,
} from "@filedit/testkit";
import { bw1BitPdfPlugin } from "../bw-1bit";
import { grayscalePdfPlugin } from "../grayscale";
import { invertPdfPlugin } from "../invert";
import { pageColorPdfPlugin } from "../page-color";
import { repairPdfPlugin } from "../repair";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("packages/tools-optimize golden tests", () => {
  it("optimize.grayscale emits genuine 8-bit /DeviceGray PDF stream", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("color.pdf", "application/pdf", loadPhase1Fixture("vn_color_chart.pdf"));
    const res = await grayscalePdfPlugin.run(makeCtx(store), [f], { dpi: 96 });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    const json = JSON.stringify(getPdfJson(out));
    expect(json).toContain('"/DeviceGray"');
    expect(json).toContain('"/BitsPerComponent":8');
  });

  it("optimize.bw-1bit emits genuine 1-bit /BitsPerComponent 1 black & white PDF", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("color.pdf", "application/pdf", loadPhase1Fixture("vn_color_chart.pdf"));
    const res = await bw1BitPdfPlugin.run(makeCtx(store), [f], {
      dpi: 96,
      threshold: 165,
      dither: "none",
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    const json = JSON.stringify(getPdfJson(out));
    expect(json).toContain('"/DeviceGray"');
    expect(json).toContain('"/BitsPerComponent":1');
  });

  it("optimize.invert flips bright background into dark mode", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("color.pdf", "application/pdf", loadPhase1Fixture("vn_color_chart.pdf"));
    const origPng = renderPdfPageViaPdftoppm(await store.getBytes(f), 1, 72);
    const origStats = await sharp(origPng).stats();
    const res = await invertPdfPlugin.run(makeCtx(store), [f], { dpi: 96 });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    const invPng = renderPdfPageViaPdftoppm(out, 1, 72);
    const invStats = await sharp(invPng).stats();
    expect(invStats.channels[0]!.mean).toBeLessThan(origStats.channels[0]!.mean - 100);
  });

  it("optimize.page-color tints bright white background toward warm paper #FAF3E0", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("color.pdf", "application/pdf", loadPhase1Fixture("vn_color_chart.pdf"));
    const res = await pageColorPdfPlugin.run(makeCtx(store), [f], {
      backgroundColor: "#FAF3E0",
      strength: 1,
      dpi: 96,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    const png = renderPdfPageViaPdftoppm(out, 1, 72);
    const raw = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    // Top-left corner pixel should be warm tinted (R > B)
    const r = raw.data[0]!;
    const b = raw.data[2]!;
    expect(r).toBeGreaterThan(b + 10);
  });

  it("optimize.repair recovers locked Phase 0 sample_corrupted_xref.pdf into valid 3-page PDF", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("corrupted.pdf", "application/pdf", loadFixture("sample_corrupted_xref.pdf"));
    const res = await repairPdfPlugin.run(makeCtx(store), [f], { aggressiveRebuild: true });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 3);
  });

  it("optimize.repair recovers complete PDF with zeroed xref table", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("zeroed.pdf", "application/pdf", loadPhase1Fixture("corrupted_xref_complete.pdf"));
    const res = await repairPdfPlugin.run(makeCtx(store), [f], { aggressiveRebuild: true });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 6);
  });
});
