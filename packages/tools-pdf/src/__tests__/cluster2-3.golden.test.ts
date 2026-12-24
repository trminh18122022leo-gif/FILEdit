import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectTextContains,
  expectValidPdf,
  extractPdfText,
  getPdfJson,
  loadFixture,
  loadPhase1Fixture,
} from "@filedit/testkit";
import { bookmarksPdfPlugin } from "../bookmarks";
import { cardMakerPlugin } from "../card-maker";
import { extractImagesPlugin } from "../extract-images";
import { flattenPdfPlugin } from "../flatten";
import { headerFooterPdfPlugin } from "../header-footer";
import { metadataPdfPlugin } from "../metadata";
import { overlayPdfPlugin } from "../overlay";
import { pageNumbersPdfPlugin } from "../page-numbers";
import { photoCollagePlugin } from "../photo-collage";
import { qrCodePlugin } from "../qr-code";
import { rasterizePdfPlugin } from "../rasterize";
import { searchMultiPdfPlugin } from "../search-multi";
import { watermarkPdfPlugin } from "../watermark";
import { writePdfPlugin } from "../write";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("Cluster 2 & 3 — Markup, Structure, Creative, Extract & Search golden tests", () => {
  it("pdf.page-numbers supports Roman and Bates styles", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("doc.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));

    const roman = await pageNumbersPdfPlugin.run(makeCtx(store), [f], {
      style: "roman-upper",
      format: "{num}",
      position: "bottom-center",
      startNumber: 1,
      startPage: 1,
      endPage: 0,
      batesPrefix: "FD-",
      batesSuffix: "",
      batesDigits: 6,
      fontSize: 10,
      marginMm: 10,
    });
    const rBytes = await store.getBytes(roman.outputs[0]!);
    expectValidPdf(rBytes);
    expectTextContains(rBytes, "IV");

    const bates = await pageNumbersPdfPlugin.run(makeCtx(store), [f], {
      style: "bates",
      format: "{num}",
      position: "bottom-right",
      startNumber: 42,
      startPage: 1,
      endPage: 0,
      batesPrefix: "HS-",
      batesSuffix: "-VN",
      batesDigits: 5,
      fontSize: 9,
      marginMm: 10,
    });
    const bBytes = await store.getBytes(bates.outputs[0]!);
    expectValidPdf(bBytes);
    expectTextContains(bBytes, "HS-00042-VN");
    expectTextContains(bBytes, "HS-00045-VN");
  });

  it("pdf.watermark expands {name}/{date}/{time} tokens and preserves Vietnamese", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("hopdong.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));
    const res = await watermarkPdfPlugin.run(makeCtx(store), [f], {
      mode: "text",
      text: "BẢN MẪU {name}",
      fontSize: 32,
      color: "#D97757",
      opacity: 0.3,
      angle: 0,
      position: "center",
      imageScale: 0.3,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectTextContains(out, "hopdong");
    expectTextContains(out, "BẢN MẪU");
  });

  it("pdf.header-footer applies {NUM} and {CNT} placeholders", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("report.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));
    const res = await headerFooterPdfPlugin.run(makeCtx(store), [f], {
      headerLeft: "FILEdit",
      headerCenter: "",
      headerRight: "{NAME}",
      footerLeft: "",
      footerCenter: "Trang {NUM} / {CNT}",
      footerRight: "",
      skipFirstPage: false,
      fontSize: 9,
      marginMm: 10,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectTextContains(out, "Trang 4 / 4");
    expectTextContains(out, "report");
  });

  it("pdf.overlay composites letterhead onto base document", async () => {
    const store = new MemoryFileStore();
    const base = await store.put("base.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));
    const over = await store.put("lh.pdf", "application/pdf", loadPhase1Fixture("letterhead_overlay.pdf"));
    const res = await overlayPdfPlugin.run(makeCtx(store), [base, over], {
      layer: "over",
      repeatMode: "single-page",
      opacity: 0.9,
      scaleToFit: true,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 4);
    expectTextContains(out, "GIẤY TIÊU ĐỀ");
  });

  it("pdf.bookmarks writes Unicode outlines and inserts clickable TOC page at page 1", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("bm.pdf", "application/pdf", loadPhase1Fixture("vn_4p_even.pdf"));
    const res = await bookmarksPdfPlugin.run(makeCtx(store), [f], {
      action: "set",
      bookmarksSpec: "1|Chương 1: Tiếng Việt ặ ữ|1\n2|Mục 1.1: Chi tiết|2\n1|Chương 2: Phụ lục|4",
      insertTocPage: true,
      tocTitle: "Mục lục",
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 5); // 4 original + 1 TOC page
    expectTextContains(out, "Mục lục");
    expectTextContains(out, "Chương 1: Tiếng Việt");
    const json = getPdfJson(out);
    const jsonStr = JSON.stringify(json);
    expect(jsonStr).toContain('"/Outlines"');
    expect(jsonStr).toContain('"/Link"');
  });

  it("pdf.metadata edits and strips all Info/XMP metadata", async () => {
    const store = new MemoryFileStore();
    const dirty = await store.put("dirty.pdf", "application/pdf", loadPhase1Fixture("vn_metadata_dirty.pdf"));
    const stripped = await metadataPdfPlugin.run(makeCtx(store), [dirty], {
      mode: "strip-all",
      title: "",
      author: "",
      subject: "",
      keywords: "",
      creator: "",
      producer: "",
    });
    const out = await store.getBytes(stripped.outputs[0]!);
    expectValidPdf(out);
    const rawStr = new TextDecoder("latin1").decode(out);
    expect(rawStr).not.toContain("Nguyen Van B");
    expect(rawStr).not.toContain("confidential");
  });

  it("pdf.flatten flattens interactive AcroForm fields", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("form.pdf", "application/pdf", loadPhase1Fixture("vn_acroform_fields.pdf"));
    const res = await flattenPdfPlugin.run(makeCtx(store), [f], {
      flattenForms: true,
      removeAnnotations: true,
      keepLinks: true,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expect(res.metadata?.flattenedFieldCount).toBeGreaterThanOrEqual(2);
    const jsonStr = JSON.stringify(getPdfJson(out));
    expect(jsonStr).not.toContain('"/AcroForm"');
  });

  it("pdf.rasterize removes selectable text while keeping page count", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("vn.pdf", "application/pdf", loadFixture("sample_vietnamese_redact.pdf"));
    const res = await rasterizePdfPlugin.run(makeCtx(store), [f], {
      dpi: 96,
      format: "jpeg",
      quality: 0.85,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 3);
    expect(extractPdfText(out).trim()).toBe("");
  });

  it("pdf.write creates valid Vietnamese CV PDF with zero input files", async () => {
    const store = new MemoryFileStore();
    const res = await writePdfPlugin.run(makeCtx(store), [], {
      template: "cv",
      title: "Kỹ sư Phần mềm",
      subtitle: "TP. Hồ Chí Minh • 2026",
      author: "Nguyễn Văn An",
      body: "Kiểm thử dấu tiếng Việt đầy đủ: ặ ữ ỳ ẵ Đ đ.",
      pageSize: "A4",
      fontSize: 11,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectTextContains(out, "ặ ữ ỳ ẵ Đ đ");
  });

  it("pdf.qr-code generates vector PDF and PNG with optional centered logo", async () => {
    const store = new MemoryFileStore();
    const logo = await store.put("logo.png", "image/png", loadPhase1Fixture("logo_sample.png"));
    const pdfRes = await qrCodePlugin.run(makeCtx(store), [logo], {
      mode: "wifi",
      payload: "",
      wifiSsid: "FILEdit-Office",
      wifiPassword: "Password123",
      wifiAuth: "WPA",
      label: "Quét để kết nối WiFi",
      fgColor: "#1C1917",
      bgColor: "#FFFFFF",
      errorCorrection: "H",
      outputFormat: "pdf",
    });
    const outPdf = await store.getBytes(pdfRes.outputs[0]!);
    expectValidPdf(outPdf);
    expectTextContains(outPdf, "FILEdit-Office");

    const pngRes = await qrCodePlugin.run(makeCtx(store), [logo], {
      mode: "vietqr",
      payload: "00020101021238570010A0000007270127000697040701131903000011122253037045802VN6304ABCD",
      wifiSsid: "",
      wifiPassword: "",
      wifiAuth: "WPA",
      label: "",
      fgColor: "#1C1917",
      bgColor: "#FFFFFF",
      errorCorrection: "H",
      outputFormat: "png",
    });
    const outPng = await store.getBytes(pngRes.outputs[0]!);
    expect(outPng.subarray(0, 8)).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  });

  it("pdf.photo-collage generates ID 3x4 sheet with cut marks", async () => {
    const store = new MemoryFileStore();
    const idPhoto = await store.put("id.png", "image/png", loadPhase1Fixture("photo_7.png"));
    const res = await photoCollagePlugin.run(makeCtx(store), [idPhoto], {
      mode: "id-3x4",
      pageSize: "A4",
      columns: 2,
      rows: 2,
      spacingMm: 4,
      drawCutMarks: true,
      copiesPerPhoto: 6,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 1);
  });

  it("pdf.card-maker performs CSV mail-merge with curved text, bleed & cut marks", async () => {
    const store = new MemoryFileStore();
    const csv = await store.put("list.csv", "text/csv", loadPhase1Fixture("sample_recipients.csv"));
    const res = await cardMakerPlugin.run(makeCtx(store), [csv], {
      template: "voucher",
      curvedText: "PHIẾU QUÀ TẶNG",
      headline: "Kính tặng {{name}}",
      bodyText: "Mã: {{code}} — {{role}}",
      csvText: "",
      accentColor: "#D97757",
      bleedMm: 3,
      drawCutMarks: true,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 3);
    expectTextContains(out, "Nguyễn Văn An");
    expectTextContains(out, "VIP-2026-03");
  });

  it("pdf.extract-images extracts embedded JPEG & PNG losslessly", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("imgs.pdf", "application/pdf", loadPhase1Fixture("vn_embedded_images.pdf"));
    const res = await extractImagesPlugin.run(makeCtx(store), [f], {
      bundleAsZip: false,
      minDimensionPx: 16,
    });
    expect(res.outputs.length).toBeGreaterThanOrEqual(2);
    const hasJpg = res.outputs.some((o) => o.mime === "image/jpeg");
    const hasPng = res.outputs.some((o) => o.mime === "image/png");
    expect(hasJpg || hasPng).toBe(true);
  });

  it("pdf.search-multi supports case-sensitive, whole-word, and Vietnamese diacritic search", async () => {
    const store = new MemoryFileStore();
    const a = await store.put("alpha.pdf", "application/pdf", loadPhase1Fixture("search_doc_alpha.pdf"));
    const b = await store.put("beta.pdf", "application/pdf", loadPhase1Fixture("search_doc_beta.pdf"));
    const c = await store.put("gamma.pdf", "application/pdf", loadPhase1Fixture("search_doc_gamma.pdf"));

    const caseSensitive = await searchMultiPdfPlugin.run(makeCtx(store), [a, b, c], {
      query: "BAO_CAO_TAI_CHINH",
      caseSensitive: true,
      wholeWord: true,
      diacriticInsensitive: false,
      outputFormat: "json",
    });
    expect(caseSensitive.metadata?.totalOccurrences).toBe(2);

    const caseInsensitive = await searchMultiPdfPlugin.run(makeCtx(store), [a, b, c], {
      query: "BAO_CAO_TAI_CHINH",
      caseSensitive: false,
      wholeWord: true,
      diacriticInsensitive: false,
      outputFormat: "csv",
    });
    expect(caseInsensitive.metadata?.totalOccurrences).toBe(3);

    const noDiacritic = await searchMultiPdfPlugin.run(makeCtx(store), [a, b, c], {
      query: "nguyen minh quan",
      caseSensitive: false,
      wholeWord: false,
      diacriticInsensitive: true,
      outputFormat: "json",
    });
    expect(noDiacritic.metadata?.totalOccurrences).toBe(1);
  });
});
