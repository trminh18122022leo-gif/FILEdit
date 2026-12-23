import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectPageRotations,
  expectTextContains,
  expectValidPdf,
  loadFixture,
} from "@filedit/testkit";
import { rotatePdfPlugin } from "../rotate";

function makeCtx(store: MemoryFileStore, signal?: AbortSignal) {
  return {
    signal: signal ?? new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("pdf.rotate golden & invariant tests", () => {
  it("rotates all pages 90°, 180°, and 270° and preserves Vietnamese text", async () => {
    const store = new MemoryFileStore();
    const input = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );

    for (const angle of ["90", "180", "270"] as const) {
      const res = await rotatePdfPlugin.run(makeCtx(store), [input], {
        angle,
        pages: "all",
      });
      const outBytes = await store.getBytes(res.outputs[0]!);
      expectValidPdf(outBytes);
      expectPageCount(outBytes, 3);
      const deg = Number(angle);
      expectPageRotations(outBytes, [deg, deg, deg]);
      expectTextContains(outBytes, "ặ ữ ỳ ẵ Đ đ");
    }
  });

  it("rotates only selected pages (1,3)", async () => {
    const store = new MemoryFileStore();
    const input = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );

    const res = await rotatePdfPlugin.run(makeCtx(store), [input], {
      angle: "180",
      pages: "1,3",
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    expectPageRotations(outBytes, [180, 0, 180]);
  });

  it("rejects corrupted PDF and spoofed PNG", async () => {
    const store = new MemoryFileStore();
    const corrupted = await store.put(
      "bad.pdf",
      "application/pdf",
      loadFixture("sample_corrupted_xref.pdf")
    );
    const spoofed = await store.put(
      "fake.pdf",
      "application/pdf",
      loadFixture("sample_image.png")
    );

    await expect(
      rotatePdfPlugin.run(makeCtx(store), [corrupted], { angle: "90", pages: "all" })
    ).rejects.toThrow();
    await expect(
      rotatePdfPlugin.run(makeCtx(store), [spoofed], { angle: "90", pages: "all" })
    ).rejects.toThrow(/image\/png|không khớp/i);
  });

  it("honors AbortSignal cancellation", async () => {
    const store = new MemoryFileStore();
    const input = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );
    const ctrl = new AbortController();
    ctrl.abort();

    await expect(
      rotatePdfPlugin.run(makeCtx(store, ctrl.signal), [input], { angle: "90", pages: "all" })
    ).rejects.toThrow();
  });
});
