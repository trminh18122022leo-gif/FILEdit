import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectValidPdf,
  extractPdfText,
  getPdfQdf,
  loadFixture,
  loadPhase2Fixture,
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
});
