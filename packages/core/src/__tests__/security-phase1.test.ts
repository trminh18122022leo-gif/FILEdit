import { describe, expect, it } from "vitest";
import { detectMagicBytes, validateFileInput } from "../security";

describe("Phase 1 magic-bytes upgrades (UTF-8 Vietnamese text, BOM, XPS/OXPS ZIP)", () => {
  it("detects UTF-8 Vietnamese plain text and BOM-prefixed text as text/plain", () => {
    const plain = new TextEncoder().encode("Tiếng Việt: ặ ữ ỳ ẵ Đ đ\n");
    expect(detectMagicBytes(plain).mime).toBe("text/plain");
    expect(validateFileInput(plain, ["text/markdown", "text/plain"], "text/markdown").ok).toBe(true);

    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...plain]);
    expect(detectMagicBytes(withBom).mime).toBe("text/plain");
    expect(validateFileInput(withBom, ["text/csv"], "text/csv").ok).toBe(true);
  });

  it("accepts ZIP signature when tool accepts XPS/OXPS", () => {
    const zipSig = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
    expect(detectMagicBytes(zipSig).mime).toBe("application/zip");
    expect(
      validateFileInput(zipSig, ["application/vnd.ms-xpsdocument", "application/oxps"], "application/octet-stream").ok
    ).toBe(true);
    // Still rejected for PDF-only tools!
    expect(validateFileInput(zipSig, ["application/pdf"], "application/pdf").ok).toBe(false);
  });

  it("still blocks binary garbage pretending to be markdown or text", () => {
    const bin = new Uint8Array([0x00, 0x01, 0x02, 0xff, 0xfe, 0x00]);
    expect(detectMagicBytes(bin).mime).toBe("application/octet-stream");
    expect(validateFileInput(bin, ["text/plain", "text/markdown"], "text/plain").ok).toBe(false);
  });
});
