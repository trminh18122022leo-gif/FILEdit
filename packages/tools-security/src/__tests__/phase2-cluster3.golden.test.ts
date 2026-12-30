import { decode as decodePng } from "fast-png";
import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectValidPdf,
  extractPdfText,
  getPdfQdf,
  loadFixture,
  loadPhase2Fixture,
  renderPdfPageViaPdftoppm,
} from "@filedit/testkit";
import { sanitizeSecurityPlugin } from "../sanitize";
import { signDigitalPlugin } from "../sign-digital";
import { signVerifyPlugin } from "../sign-verify";
import { smartRedactSecurityPlugin } from "../smart-redact";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("Phase 2 Cluster 3 — Smart Redact, Sanitize & PKCS#7 Digital Signature", () => {
  it("security.smart-redact achieves recall >= 95% and precision >= 85% on labeled KYC benchmark", async () => {
    const store = new MemoryFileStore();
    const pdfBytes = loadPhase2Fixture("smart_redact_benchmark.pdf");
    const gtRaw = new TextDecoder().decode(loadPhase2Fixture("smart_redact_ground_truth.json"));
    const groundTruth = JSON.parse(gtRaw) as Array<{ category: string; value: string }>;

    const ref = await store.put("smart_redact_benchmark.pdf", "application/pdf", pdfBytes);
    const scanRes = await smartRedactSecurityPlugin.run(makeCtx(store), [ref], {
      preset: "all",
      scanOnly: true,
      scrubMetadata: true,
    });
    const scanJson = JSON.parse(new TextDecoder().decode(await store.getBytes(scanRes.outputs[0]!))) as {
      findings: Array<{ category: string; value: string }>;
    };

    const gtSet = new Set(groundTruth.map((g) => g.value.replace(/\s+/g, "").toLowerCase()));
    const predSet = new Set(scanJson.findings.map((f) => f.value.replace(/\s+/g, "").toLowerCase()));

    let tp = 0;
    for (const v of gtSet) {
      if (
        predSet.has(v) ||
        Array.from(predSet).some((p) => p.includes(v) || v.includes(p))
      ) {
        tp++;
      }
    }
    const recall = tp / Math.max(1, gtSet.size);
    const precision = tp / Math.max(1, predSet.size);

    console.info(
      `[SMART REDACT BENCH] TP=${tp}, GT=${gtSet.size}, Pred=${predSet.size}, Recall=${(recall * 100).toFixed(1)}%, Precision=${(precision * 100).toFixed(1)}%`
    );
    expect(recall).toBeGreaterThanOrEqual(0.95);
    expect(precision).toBeGreaterThanOrEqual(0.85);

    // Execute full KYC redaction preset
    const kycRes = await smartRedactSecurityPlugin.run(makeCtx(store), [ref], {
      preset: "kyc-vn",
      scanOnly: false,
      scrubMetadata: true,
    });
    const outBytes = await store.getBytes(kycRes.outputs[0]!);
    expectValidPdf(outBytes);
    const leaked = extractPdfText(outBytes);
    expect(leaked).not.toContain("001099000123");
  });

  it("security.sanitize strips JavaScript, attachments, metadata, and annotations", async () => {
    const store = new MemoryFileStore();
    const bytes = loadPhase2Fixture("dirty_js_attach_meta.pdf");
    const ref = await store.put("dirty.pdf", "application/pdf", bytes);

    const res = await sanitizeSecurityPlugin.run(makeCtx(store), [ref], {
      removeMetadata: true,
      removeAttachments: true,
      removeJavaScript: true,
      removeAnnotations: true,
      removeBookmarks: true,
      flattenForms: true,
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    const qdf = getPdfQdf(outBytes);
    expect(qdf).not.toContain("/JavaScript");
    expect(qdf).not.toContain("/EmbeddedFiles");
    expect(qdf).not.toContain("/OpenAction");
  });

  it("sign.digital signs with PKCS#7 detached (.p12) and sign.verify detects both valid and tampered PDFs", async () => {
    const store = new MemoryFileStore();
    const pdfBytes = loadPhase2Fixture("compare_doc_v1.pdf");
    const p12Bytes = loadPhase2Fixture("test_signer_rsa2048.p12");

    const pdfRef = await store.put("contract.pdf", "application/pdf", pdfBytes);
    const p12Ref = await store.put("signer.p12", "application/x-pkcs12", p12Bytes);

    const signRes = await signDigitalPlugin.run(makeCtx(store), [pdfRef, p12Ref], {
      p12Base64: "",
      password: "filedit-test-p12",
      signerName: "FILEdit Test Signer",
      reason: "Kiểm thử ký số PKCS#7 Phase 2",
      location: "Hà Nội, Việt Nam",
      pageNumber: 1,
    });
    const signedBytes = await store.getBytes(signRes.outputs[0]!);
    expectValidPdf(signedBytes);
    expect(new TextDecoder("latin1").decode(signedBytes)).toContain("/ByteRange");

    // Verify valid signed PDF offline
    const signedRef = await store.put("signed.pdf", "application/pdf", signedBytes);
    const verifyOk = await signVerifyPlugin.run(makeCtx(store), [signedRef], {
      checkOnlineRevocation: false,
    });
    const okMeta = verifyOk.metadata as Record<string, unknown>;
    console.info("[SIGN.VERIFY VALID]", okMeta);
    expect(okMeta.signed).toBe(true);
    expect(okMeta.valid).toBe(true);
    expect(okMeta.documentModified).toBe(false);
    expect(okMeta.revocationStatus).toBe("skipped-offline");
    expectValidPdf(await store.getBytes(verifyOk.outputs[0]!));

    // Flip 1 byte in signed content region and confirm tamper detection
    const tampered = signedBytes.slice();
    tampered[20] = (tampered[20]! ^ 0xff) & 0xff;
    const tamperedRef = await store.put("tampered.pdf", "application/pdf", tampered);
    const verifyBad = await signVerifyPlugin.run(makeCtx(store), [tamperedRef], {
      checkOnlineRevocation: false,
    });
    const badMeta = verifyBad.metadata as Record<string, unknown>;
    console.info("[SIGN.VERIFY TAMPERED]", badMeta);
    expect(badMeta.valid).toBe(false);
    expect(badMeta.documentModified).toBe(true);
  });

  it("sign.digital + sign.verify succeed with Phase 0 test_signer.p12 and detect 1-byte tampering (P0-P2-02)", async () => {
    const store = new MemoryFileStore();
    const pdfBytes = loadPhase2Fixture("compare_doc_v1.pdf");
    const p12Bytes = loadFixture("test_signer.p12");

    const pdfRef = await store.put("contract-p0.pdf", "application/pdf", pdfBytes);
    const p12Ref = await store.put("test_signer.p12", "application/x-pkcs12", p12Bytes);

    const signRes = await signDigitalPlugin.run(makeCtx(store), [pdfRef, p12Ref], {
      p12Base64: "",
      password: "123456",
      signerName: "",
      reason: "Kiểm thử test_signer.p12",
      location: "Việt Nam",
      pageNumber: 1,
    });
    const signedBytes = await store.getBytes(signRes.outputs[0]!);
    expectValidPdf(signedBytes);

    const signedRef = await store.put("signed-p0.pdf", "application/pdf", signedBytes);
    const verifyOk = await signVerifyPlugin.run(makeCtx(store), [signedRef], {
      checkOnlineRevocation: false,
    });
    const okMeta = verifyOk.metadata as Record<string, unknown>;
    console.info("[SIGN.VERIFY test_signer.p12 VALID]", okMeta);
    expect(okMeta.signed).toBe(true);
    expect(okMeta.valid).toBe(true);
    expect(okMeta.documentModified).toBe(false);
    expect(okMeta.digestMatch).toBe(true);
    expect(okMeta.signatureCryptValid).toBe(true);

    const tampered = signedBytes.slice();
    tampered[20] = (tampered[20]! ^ 0xff) & 0xff;
    const tamperedRef = await store.put("tampered-p0.pdf", "application/pdf", tampered);
    const verifyBad = await signVerifyPlugin.run(makeCtx(store), [tamperedRef], {
      checkOnlineRevocation: false,
    });
    const badMeta = verifyBad.metadata as Record<string, unknown>;
    expect(badMeta.valid).toBe(false);
    expect(badMeta.documentModified).toBe(true);
  });

  it("smart-redact (kyc-vn) detects and permanently blacks out CCCD, phone, and STK on sample_vietnamese_redact.pdf", async () => {
    const store = new MemoryFileStore();
    const pdfBytes = loadFixture("sample_vietnamese_redact.pdf");
    const ref = await store.put("sample_vietnamese_redact.pdf", "application/pdf", pdfBytes);

    // 1. Scan-only must return distinct findings for CCCD, phone, and bank account (STK)
    const scanRes = await smartRedactSecurityPlugin.run(makeCtx(store), [ref], {
      preset: "kyc-vn",
      scanOnly: true,
      scrubMetadata: true,
    });
    const scanData = JSON.parse(new TextDecoder().decode(await store.getBytes(scanRes.outputs[0]!))) as {
      findings: Array<{ category: string; value: string; pageNumber: number }>;
    };
    expect(scanData.findings.some((f) => f.category === "cccd" && f.value === "001099000123")).toBe(true);
    expect(scanData.findings.some((f) => f.category === "vn_phone" && f.value === "0901234567")).toBe(true);
    expect(scanData.findings.some((f) => f.category === "bank_account" && f.value === "19030000111222")).toBe(true);

    // 2. Full redaction must yield 0 text/QDF leaks AND solid black pixels on rasterized page
    const redRes = await smartRedactSecurityPlugin.run(makeCtx(store), [ref], {
      preset: "kyc-vn",
      scanOnly: false,
      scrubMetadata: true,
    });
    const outBytes = await store.getBytes(redRes.outputs[0]!);
    expectValidPdf(outBytes);
    const pdfText = extractPdfText(outBytes);
    const qdfText = getPdfQdf(outBytes);
    for (const secret of ["001099000123", "0901234567", "19030000111222"]) {
      expect(pdfText, `pdftotext leaked ${secret}`).not.toContain(secret);
      expect(qdfText, `qpdf --qdf leaked ${secret}`).not.toContain(secret);
    }

    // Verify rasterized page 1 actually contains solid-black redaction bars in the PII vertical band
    const origPng = decodePng(renderPdfPageViaPdftoppm(pdfBytes, 1, 96));
    const redPng = decodePng(renderPdfPageViaPdftoppm(outBytes, 1, 96));
    let blackBarsOnStkRow = 0;
    const minW = Math.min(origPng.width, redPng.width);
    const minH = Math.min(origPng.height, redPng.height);
    for (let y = 0; y < minH; y++) {
      let rowBlack = 0;
      for (let x = 0; x < minW; x++) {
        const i = (y * redPng.width + x) * redPng.channels;
        if (redPng.data[i]! < 12 && redPng.data[i + 1]! < 12 && redPng.data[i + 2]! < 12) {
          rowBlack++;
        }
      }
      if (rowBlack >= 60) blackBarsOnStkRow++;
    }
    // 3 redacted lines (CCCD, phone, STK) -> substantial black bars burned on page 1 raster
    expect(blackBarsOnStkRow).toBeGreaterThanOrEqual(20);
  });
});
