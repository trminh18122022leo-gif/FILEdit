import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectTextContains,
  expectValidPdf,
  getPageDimensions,
  loadFixture,
  loadPhase1Fixture,
  renderPdfPageViaPdftoppm,
} from "@filedit/testkit";
import { assemblePdfPlugin } from "../assemble";
import { bookletPdfPlugin } from "../booklet";
import { cropPdfPlugin } from "../crop";
import { extractPagesPlugin } from "../extract-pages";
import { nupPdfPlugin } from "../nup";
import { organizePdfPlugin } from "../organize";
import { posterPdfPlugin } from "../poster";
import { printWizardPdfPlugin } from "../print-wizard";
import { removeBlankPdfPlugin } from "../remove-blank";
import { removePagesPlugin } from "../remove-pages";
import { resizePdfPlugin } from "../resize";
import { splitPdfPlugin } from "../split";
import { splitHalfPdfPlugin } from "../split-half";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("Cluster 1 — Organize & Print Imposition golden tests", () => {
  it("pdf.assemble mixes PDF + JPG + PNG with custom page order & rotation", async () => {
    const store = new MemoryFileStore();
    const pdf = await store.put("doc.pdf", "application/pdf", loadFixture("sample_vietnamese_redact.pdf"));
    const jpg = await store.put("p1.jpg", "image/jpeg", loadPhase1Fixture("photo_1.jpg"));
    const png = await store.put("p3.png", "image/png", loadPhase1Fixture("photo_3.png"));

    const order = JSON.stringify([
      { fileIndex: 1, pageIndex: 0, rotate: 0 },
      { fileIndex: 0, pageIndex: 0, rotate: 90 },
      { fileIndex: 2, pageIndex: 0, rotate: 0 },
    ]);
    const res = await assemblePdfPlugin.run(makeCtx(store), [pdf, jpg, png], {
      pageOrder: order,
      outputName: "mixed.pdf",
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 3);
    expectTextContains(out, "NGUYỄN VĂN A");
  });

  it("pdf.split mode=range splits into requested groups", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("bm.pdf", "application/pdf", loadPhase1Fixture("vn_bookmarked_6p.pdf"));
    const res = await splitPdfPlugin.run(makeCtx(store), [f], {
      mode: "range",
      ranges: "1-2; 3-5; 6",
      blankThreshold: 0.992,
      maxSizeMB: 10,
    });
    expect(res.outputs).toHaveLength(3);
    expectPageCount(await store.getBytes(res.outputs[0]!), 2);
    expectPageCount(await store.getBytes(res.outputs[1]!), 3);
    expectPageCount(await store.getBytes(res.outputs[2]!), 1);
  });

  it("pdf.split mode=bookmark splits by top-level Unicode outlines", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("bm.pdf", "application/pdf", loadPhase1Fixture("vn_bookmarked_6p.pdf"));
    const res = await splitPdfPlugin.run(makeCtx(store), [f], {
      mode: "bookmark",
      ranges: "",
      blankThreshold: 0.992,
      maxSizeMB: 10,
    });
    expect(res.outputs).toHaveLength(3);
    expectPageCount(await store.getBytes(res.outputs[0]!), 2);
    expectPageCount(await store.getBytes(res.outputs[1]!), 2);
    expectPageCount(await store.getBytes(res.outputs[2]!), 2);
    expectTextContains(await store.getBytes(res.outputs[1]!), "ặ ữ ỳ ẵ Đ đ");
  });

  it("pdf.split mode=blank splits at blank separator pages", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("blanks.pdf", "application/pdf", loadPhase1Fixture("vn_with_blanks_5p.pdf"));
    const res = await splitPdfPlugin.run(makeCtx(store), [f], {
      mode: "blank",
      ranges: "",
      blankThreshold: 0.9995,
      maxSizeMB: 10,
    });
    expect(res.outputs).toHaveLength(3);
    for (const o of res.outputs) {
      const b = await store.getBytes(o);
      expectValidPdf(b);
      expectPageCount(b, 1);
    }
  });

  it("pdf.split mode=size keeps multi-page chunks within maxSizeMB limit", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("heavy.pdf", "application/pdf", loadPhase1Fixture("heavy_12p_for_size_split.pdf"));
    const res = await splitPdfPlugin.run(makeCtx(store), [f], {
      mode: "size",
      ranges: "",
      blankThreshold: 0.992,
      maxSizeMB: 0.25,
    });
    expect(res.outputs.length).toBeGreaterThanOrEqual(2);
    let totalPages = 0;
    for (const o of res.outputs) {
      const b = await store.getBytes(o);
      expectValidPdf(b);
      expect(b.byteLength).toBeLessThanOrEqual(0.25 * 1024 * 1024);
      const dims = getPageDimensions(b);
      totalPages += dims.length;
    }
    expect(totalPages).toBe(12);
  });

  it("pdf.remove-pages removes requested pages and rejects removing all", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("bm.pdf", "application/pdf", loadPhase1Fixture("vn_bookmarked_6p.pdf"));
    const res = await removePagesPlugin.run(makeCtx(store), [f], { pages: "2, 4-5" });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 3);
    await expect(removePagesPlugin.run(makeCtx(store), [f], { pages: "1-6" })).rejects.toThrow(/toàn bộ/i);
  });

  it("pdf.extract-pages supports combined and separate output", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("bm.pdf", "application/pdf", loadPhase1Fixture("vn_bookmarked_6p.pdf"));
    const combined = await extractPagesPlugin.run(makeCtx(store), [f], { pages: "1, 3", separateFiles: false });
    expectPageCount(await store.getBytes(combined.outputs[0]!), 2);
    const sep = await extractPagesPlugin.run(makeCtx(store), [f], { pages: "1, 3", separateFiles: true });
    expect(sep.outputs).toHaveLength(2);
  });

  it("pdf.organize reorders, duplicates, and rotates pages", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("four.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));
    const res = await organizePdfPlugin.run(makeCtx(store), [f], { pageSpec: "4, 1:90, 2, 1" });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 4);
  });

  it("pdf.remove-blank removes blank pages cleanly", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("blanks.pdf", "application/pdf", loadPhase1Fixture("vn_with_blanks_5p.pdf"));
    const res = await removeBlankPdfPlugin.run(makeCtx(store), [f], {
      sensitivity: 0.9995,
      whiteLevel: 245,
      keepAtLeastOne: false,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 3);
    expectTextContains(out, "Phần A");
    expectTextContains(out, "Phần C");
  });

  it("pdf.crop auto-detects wide white margins and shrinks MediaBox", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("wide.pdf", "application/pdf", loadPhase1Fixture("vn_wide_margins.pdf"));
    const before = getPageDimensions(await store.getBytes(f))[0]!;
    const res = await cropPdfPlugin.run(makeCtx(store), [f], {
      autoDetectMargins: true,
      paddingMm: 2,
      topMm: 0,
      rightMm: 0,
      bottomMm: 0,
      leftMm: 0,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    const after = getPageDimensions(out)[0]!;
    expect(after.width).toBeLessThan(before.width - 150);
    expect(after.height).toBeLessThan(before.height - 250);
  });

  it("pdf.resize resizes A4 to A3 accurately", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("four.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));
    const res = await resizePdfPlugin.run(makeCtx(store), [f], {
      paperSize: "A3",
      orientation: "portrait",
      fitMode: "contain",
      customWidthMm: 210,
      customHeightMm: 297,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    const dim = getPageDimensions(out)[0]!;
    expect(Math.abs(dim.width - 841.89)).toBeLessThan(2);
    expect(Math.abs(dim.height - 1190.55)).toBeLessThan(2);
  });

  it("pdf.nup 4-up with combineFilesFirst=true imposes multiple PDFs onto 1 sheet", async () => {
    const store = new MemoryFileStore();
    const a = await store.put("a.pdf", "application/pdf", loadPhase1Fixture("batch_sample_1.pdf"));
    const b = await store.put("b.pdf", "application/pdf", loadPhase1Fixture("batch_sample_2.pdf"));
    const c = await store.put("c.pdf", "application/pdf", loadPhase1Fixture("batch_sample_3.pdf"));
    const d = await store.put("d.pdf", "application/pdf", loadPhase1Fixture("batch_sample_4.pdf"));
    const res = await nupPdfPlugin.run(makeCtx(store), [a, b, c, d], {
      pagesPerSheet: "4",
      combineFilesFirst: true,
      paperSize: "A4",
      orientation: "portrait",
      marginMm: 8,
      drawBorder: true,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 1);
  });

  it("pdf.booklet creates saddle-stitch sheets padded to multiple of 4", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("odd.pdf", "application/pdf", loadPhase1Fixture("vn_3p_odd.pdf"));
    const res = await bookletPdfPlugin.run(makeCtx(store), [f], {
      targetPaper: "A4",
      gutterMm: 4,
      drawFoldLine: true,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 2); // 4 padded pages -> 2 landscape sheet sides
  });

  it("pdf.poster splits 1 page into 2x2 tiles with overlap", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("poster.pdf", "application/pdf", loadPhase1Fixture("vn_poster_1p.pdf"));
    const res = await posterPdfPlugin.run(makeCtx(store), [f], {
      cols: 2,
      rows: 2,
      overlapMm: 10,
      paperSize: "A4",
      drawCutMarks: true,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 4);
    const png = renderPdfPageViaPdftoppm(out, 1, 72);
    expect(png.byteLength).toBeGreaterThan(1000);
  });

  it("pdf.split-half splits landscape spread into 2 portrait pages", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("spread.pdf", "application/pdf", loadPhase1Fixture("vn_book_spread_landscape.pdf"));
    const origDim = getPageDimensions(await store.getBytes(f))[0]!;
    const res = await splitHalfPdfPlugin.run(makeCtx(store), [f], {
      direction: "vertical",
      readingOrder: "ltr",
      gutterTrimPercent: 0,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 2);
    const dims = getPageDimensions(out);
    expect(Math.abs(dims[0]!.width - origDim.width / 2)).toBeLessThan(2);
  });

  it("pdf.print-wizard outputs odd and reversed even PDFs for manual duplex", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("odd.pdf", "application/pdf", loadPhase1Fixture("vn_3p_odd.pdf"));
    const res = await printWizardPdfPlugin.run(makeCtx(store), [f], {
      reverseEvenPages: true,
      padOddTotal: true,
    });
    expect(res.outputs).toHaveLength(2);
    const oddBytes = await store.getBytes(res.outputs[0]!);
    const evenBytes = await store.getBytes(res.outputs[1]!);
    expectValidPdf(oddBytes);
    expectValidPdf(evenBytes);
    expectPageCount(oddBytes, 2);
    expectPageCount(evenBytes, 2); // padded with 1 blank page
  });
});
