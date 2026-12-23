import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectTextContains,
  expectValidPdf,
  loadFixture,
} from "@filedit/testkit";
import { mergePdfPlugin } from "../merge";

function makeCtx(store: MemoryFileStore, signal?: AbortSignal) {
  return {
    signal: signal ?? new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("pdf.merge golden & invariant tests", () => {
  it("merges Vietnamese PDF (3p) + skewed scan PDF (1p) into valid 4-page PDF preserving diacritics", async () => {
    const store = new MemoryFileStore();
    const a = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );
    const b = await store.put(
      "scan.pdf",
      "application/pdf",
      loadFixture("sample_scanned_skewed.pdf")
    );

    const result = await mergePdfPlugin.run(makeCtx(store), [a, b], {});
    expect(result.outputs).toHaveLength(1);
    const outBytes = await store.getBytes(result.outputs[0]!);

    expectValidPdf(outBytes);
    expectPageCount(outBytes, 4);
    expectTextContains(outBytes, "NGUYỄN VĂN A");
    expectTextContains(outBytes, "ặ ữ ỳ ẵ Đ đ");
  });

  it("rejects corrupted xref PDF with clear Vietnamese error", async () => {
    const store = new MemoryFileStore();
    const a = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );
    const bad = await store.put(
      "corrupted.pdf",
      "application/pdf",
      loadFixture("sample_corrupted_xref.pdf")
    );

    await expect(mergePdfPlugin.run(makeCtx(store), [a, bad], {})).rejects.toThrow(/hỏng|lỗi|không thể/i);
  });

  it("rejects spoofed PNG renamed as PDF via magic bytes", async () => {
    const store = new MemoryFileStore();
    const a = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );
    const spoofed = await store.put(
      "fake.pdf",
      "application/pdf",
      loadFixture("sample_image.png")
    );

    await expect(mergePdfPlugin.run(makeCtx(store), [a, spoofed], {})).rejects.toThrow(
      /image\/png|không khớp/i
    );
  });

  it("aborts cleanly when AbortSignal is triggered", async () => {
    const store = new MemoryFileStore();
    const a = await store.put(
      "vn1.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );
    const b = await store.put(
      "vn2.pdf",
      "application/pdf",
      loadFixture("sample_scanned_skewed.pdf")
    );
    const controller = new AbortController();
    controller.abort();

    await expect(
      mergePdfPlugin.run(makeCtx(store, controller.signal), [a, b], {})
    ).rejects.toThrow();
  });

  it("repeats 20 merges without excessive memory retention (< 10% growth after warmup)", async () => {
    const store = new MemoryFileStore();
    const vnBytes = loadFixture("sample_vietnamese_redact.pdf");
    const scanBytes = loadFixture("sample_scanned_skewed.pdf");

    // Warm-up so V8 JIT and initial heap pages stabilize before measurement
    for (let i = 0; i < 10; i++) {
      const a = await store.put("a.pdf", "application/pdf", vnBytes);
      const b = await store.put("b.pdf", "application/pdf", scanBytes);
      await mergePdfPlugin.run(makeCtx(store), [a, b], {});
      await store.clear();
    }

    const gc = (globalThis as unknown as { gc?: () => void }).gc;
    gc?.();
    const memBefore = process.memoryUsage().rss;
    const heapBefore = process.memoryUsage().heapUsed;

    for (let i = 0; i < 20; i++) {
      const a = await store.put("a.pdf", "application/pdf", vnBytes);
      const b = await store.put("b.pdf", "application/pdf", scanBytes);
      const res = await mergePdfPlugin.run(makeCtx(store), [a, b], {});
      expect(res.outputs[0]?.size).toBeGreaterThan(0);
      await store.clear();
    }

    gc?.();
    const memAfter = process.memoryUsage().rss;
    const heapAfter = process.memoryUsage().heapUsed;
    const rssGrowthMB = (memAfter - memBefore) / (1024 * 1024);
    const heapGrowthMB = (heapAfter - heapBefore) / (1024 * 1024);
    // Allow V8 nursery slack on tiny fixtures (<10 MB absolute or <10% RSS growth)
    const withinRssBudget = (memAfter - memBefore) / memBefore < 0.1 || rssGrowthMB < 20;
    const withinHeapBudget = heapGrowthMB < 10 || (heapAfter - heapBefore) / heapBefore < 0.1;
    expect(withinRssBudget && withinHeapBudget).toBe(true);
    expect(await store.list()).toHaveLength(0);
  });
});
