import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectPixelMatch,
  expectTextContains,
  expectValidPdf,
  loadFixture,
  loadPhase1Fixture,
  renderPdfPageViaPdftoppm,
} from "@filedit/testkit";
import { passwordGenPlugin } from "../password-gen";
import { signSimplePlugin } from "../sign-simple";
import { unlockPdfPlugin } from "../unlock";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("Cluster 3 — security.unlock, security.password-gen, sign.simple golden tests", () => {
  it("security.unlock decrypts AES-256 fixture with correct password and rejects wrong password", async () => {
    const store = new MemoryFileStore();
    const enc = await store.put("enc.pdf", "application/pdf", loadFixture("sample_encrypted_aes256.pdf"));

    await expect(
      unlockPdfPlugin.run(makeCtx(store), [enc], { password: "WrongPassword!" })
    ).rejects.toThrow(/không đúng|mật khẩu/i);

    const res = await unlockPdfPlugin.run(makeCtx(store), [enc], { password: "TestPass123!" });
    const out = await store.getBytes(res.outputs[0]!);
    // Must pass qpdf --check WITHOUT password
    expectValidPdf(out);
    expectPageCount(out, 3);
    expectTextContains(out, "ặ ữ ỳ ẵ Đ đ");
  });

  it("security.password-gen generates strong WebCrypto passwords and passphrases", async () => {
    const store = new MemoryFileStore();
    const res = await passwordGenPlugin.run(makeCtx(store), [], {
      mode: "random",
      length: 24,
      count: 6,
      includeUpper: true,
      includeLower: true,
      includeDigits: true,
      includeSymbols: true,
      excludeAmbiguous: true,
    });
    const passwords = res.metadata?.passwords as string[];
    expect(passwords).toHaveLength(6);
    expect(new Set(passwords).size).toBe(6);
    for (const pw of passwords) {
      expect(pw).toHaveLength(24);
      expect(pw).not.toMatch(/[O0Il1]/);
    }
    expect(Number(res.metadata?.entropyBits)).toBeGreaterThan(120);
  });

  it("sign.simple places transparent PNG signature and alters rendered pixels cleanly", async () => {
    const store = new MemoryFileStore();
    const pdf = await store.put("doc.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));
    const sig = await store.put("sig.png", "image/png", loadPhase1Fixture("signature_sample.png"));
    const beforePng = renderPdfPageViaPdftoppm(await store.getBytes(pdf), 4, 72);

    const res = await signSimplePlugin.run(makeCtx(store), [pdf, sig], {
      signerName: "",
      signatureDataUrl: "",
      pageNumber: 0,
      xPercent: 55,
      yPercent: 12,
      widthPercent: 28,
      includeDate: true,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 4);
    const afterPng = renderPdfPageViaPdftoppm(out, 4, 72);
    // Pixels must differ (confirming signature rendered visibly on page 4)
    await expect(expectPixelMatch(afterPng, beforePng, 0.001)).rejects.toThrow();
  });
});
