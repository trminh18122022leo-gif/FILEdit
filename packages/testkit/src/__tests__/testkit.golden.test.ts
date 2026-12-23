import { describe, expect, it } from "vitest";
import {
  expectEncryptedPdf,
  expectPageCount,
  expectPixelMatch,
  expectTextContains,
  expectValidPdf,
  loadFixture,
  verifyFixtureChecksums,
} from "../index";

describe("testkit golden verification on locked fixtures", () => {
  it("verifies all fixture SHA-256 checksums against manifest.json", () => {
    const check = verifyFixtureChecksums();
    expect(check.errors).toEqual([]);
    expect(check.ok).toBe(true);
  });

  it("validates sample_vietnamese_redact.pdf with real qpdf & pdftotext", () => {
    const pdf = loadFixture("sample_vietnamese_redact.pdf");
    expectValidPdf(pdf);
    expectPageCount(pdf, 3);
    expectTextContains(pdf, "ặ ữ ỳ ẵ Đ đ");
    expectTextContains(pdf, "NGUYỄN VĂN A");
  });

  it("validates sample_encrypted_aes256.pdf with real qpdf --show-encryption", () => {
    const enc = loadFixture("sample_encrypted_aes256.pdf");
    const info = expectEncryptedPdf(enc, { password: "TestPass123!" });
    expect(info).toContain("AES");
  });

  it("detects corrupted xref PDF via qpdf --check", () => {
    const bad = loadFixture("sample_corrupted_xref.pdf");
    expect(() => expectValidPdf(bad)).toThrow();
  });

  it("compares PNG buffer against itself with pixelmatch", async () => {
    const png = loadFixture("sample_image.png");
    const res = await expectPixelMatch(png, png, 0);
    expect(res.diffPixels).toBe(0);
    expect(res.width).toBe(800);
    expect(res.height).toBe(1100);
  });
});
