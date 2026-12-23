import { describe, expect, it } from "vitest";
import { assertSafePath, detectMagicBytes, validateFileInput } from "../security";

describe("security guard — magic bytes & path safety", () => {
  it("detects real PDF signature", () => {
    const pdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n");
    expect(detectMagicBytes(pdf).mime).toBe("application/pdf");
    expect(validateFileInput(pdf, ["application/pdf"], "application/pdf").ok).toBe(true);
  });

  it("blocks PNG spoofed as application/pdf", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    const res = validateFileInput(png, ["application/pdf"], "application/pdf");
    expect(res.ok).toBe(false);
    expect(res.detectedMime).toBe("image/png");
  });

  it("blocks ASCII and UTF-8 Vietnamese .txt renamed as .pdf", () => {
    const asciiTxt = new TextEncoder().encode("Hello plain text disguised as PDF");
    const asciiRes = validateFileInput(asciiTxt, ["application/pdf"], "application/pdf");
    expect(asciiRes.ok).toBe(false);
    expect(asciiRes.detectedMime).toBe("text/plain");

    const vnTxt = new TextEncoder().encode("Tài liệu tiếng Việt giả dạng PDF: ặ ữ ỳ ẵ Đ đ");
    const vnRes = validateFileInput(vnTxt, ["application/pdf"], "application/pdf");
    expect(vnRes.ok).toBe(false);
  });

  it("blocks unknown binary application/octet-stream bypass", () => {
    const random = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x00, 0x01, 0x02, 0x03]);
    const res = validateFileInput(random, ["application/pdf", "application/octet-stream"], "application/octet-stream");
    expect(res.ok).toBe(false);
    expect(res.detectedMime).toBe("application/octet-stream");
  });

  it("rejects empty files", () => {
    const res = validateFileInput(new Uint8Array([]), ["application/pdf"]);
    expect(res.ok).toBe(false);
  });

  it("allows safe relative paths and normalizes backslashes", () => {
    expect(assertSafePath("docs/output.pdf")).toBe("docs/output.pdf");
    expect(assertSafePath("docs\\sub\\file.pdf")).toBe("docs/sub/file.pdf");
  });

  it("blocks Path Traversal & Zip Slip using both / and \\", () => {
    const malicious = [
      "../evil.txt",
      "..\\evil.txt",
      "folder/../../etc/passwd",
      "folder\\..\\..\\Windows\\System32\\cmd.exe",
      "/etc/passwd",
      "\\Windows\\System32\\drivers\\etc\\hosts",
      "C:\\Users\\Admin\\Desktop\\hack.exe",
      "C:/Users/Admin/Desktop/hack.exe",
      "\\\\server\\share\\file.pdf",
      "valid.pdf\0.exe",
    ];
    for (const p of malicious) {
      expect(() => assertSafePath(p), `Expected rejection for ${p}`).toThrow();
    }
  });
});
