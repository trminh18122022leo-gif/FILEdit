import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectEncryptedPdf,
  expectPageCount,
  expectTextContains,
  expectValidPdf,
  loadFixture,
} from "@filedit/testkit";
import { protectPdfPlugin } from "../protect";

function makeCtx(store: MemoryFileStore, signal?: AbortSignal) {
  return {
    signal: signal ?? new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("security.protect AES-256 golden & invariant tests", () => {
  it("encrypts Vietnamese PDF with AES-256, Open/Owner passwords, and 7 restrictive permissions", async () => {
    const store = new MemoryFileStore();
    const input = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );

    const res = await protectPdfPlugin.run(makeCtx(store), [input], {
      userPassword: "OpenSecret!2026",
      ownerPassword: "OwnerMaster!2026",
      allowPrint: "none",
      allowModify: "none",
      allowExtract: false,
      allowAccessibility: true,
      allowAnnotate: false,
      allowFillForms: false,
      allowAssemble: false,
    });

    expect(res.outputs).toHaveLength(1);
    const outBytes = await store.getBytes(res.outputs[0]!);

    // Verified by REAL qpdf --show-encryption & qpdf --check & pdftotext
    const encInfo = expectEncryptedPdf(outBytes, {
      password: "OpenSecret!2026",
      ownerPassword: "OwnerMaster!2026",
      revision: 6,
      checkExtract: "not allowed",
    });
    expect(encInfo).toContain("R = 6");
    expect(encInfo).toMatch(/AESv3|256/i);

    expectValidPdf(outBytes, "OpenSecret!2026");
    expectPageCount(outBytes, 3, "OpenSecret!2026");
    expectTextContains(outBytes, "ặ ữ ỳ ẵ Đ đ", "OpenSecret!2026");
    expectTextContains(outBytes, "001099000123", "OpenSecret!2026");
  });

  it("rejects spoofed PNG and corrupted xref PDF", async () => {
    const store = new MemoryFileStore();
    const spoofed = await store.put(
      "fake.pdf",
      "application/pdf",
      loadFixture("sample_image.png")
    );
    const bad = await store.put(
      "bad.pdf",
      "application/pdf",
      loadFixture("sample_corrupted_xref.pdf")
    );
    const baseOpts = {
      userPassword: "TestPassword123!",
      ownerPassword: "",
      allowPrint: "full" as const,
      allowModify: "all" as const,
      allowExtract: true,
      allowAccessibility: true,
      allowAnnotate: true,
      allowFillForms: true,
      allowAssemble: true,
    };

    await expect(protectPdfPlugin.run(makeCtx(store), [spoofed], baseOpts)).rejects.toThrow(
      /image\/png|không khớp/i
    );
    await expect(protectPdfPlugin.run(makeCtx(store), [bad], baseOpts)).rejects.toThrow();
  });

  it("aborts cleanly when AbortSignal is already triggered", async () => {
    const store = new MemoryFileStore();
    const input = await store.put(
      "vn.pdf",
      "application/pdf",
      loadFixture("sample_vietnamese_redact.pdf")
    );
    const ctrl = new AbortController();
    ctrl.abort();

    await expect(
      protectPdfPlugin.run(makeCtx(store, ctrl.signal), [input], {
        userPassword: "TestPassword123!",
        ownerPassword: "",
        allowPrint: "full",
        allowModify: "none",
        allowExtract: false,
        allowAccessibility: true,
        allowAnnotate: false,
        allowFillForms: false,
        allowAssemble: false,
      })
    ).rejects.toThrow();
  });
});
