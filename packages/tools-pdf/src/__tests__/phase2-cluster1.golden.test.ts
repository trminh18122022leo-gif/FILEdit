import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectPixelMatch,
  expectTextContains,
  expectValidPdf,
  getPdfJson,
  loadPhase1Fixture,
  loadPhase2Fixture,
  renderPdfPageViaPdftoppm,
  verifyPhase2FixtureChecksums,
} from "@filedit/testkit";
import { editAnnotatePlugin } from "../edit-annotate";
import { editEditorPlugin } from "../edit-editor";
import { editTextReplacePlugin } from "../edit-text-replace";
import { serializeEditorObjects, type EditorObject } from "../shared/editor-model";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

function collectAnnotDicts(pdfJson: Record<string, unknown>): Array<Record<string, unknown>> {
  const objMap = (pdfJson.qpdf as Array<Record<string, { value?: Record<string, unknown> }>>)?.[1] ?? {};
  const found: Array<Record<string, unknown>> = [];
  for (const entry of Object.values(objMap)) {
    const v = entry?.value;
    if (v && (v["/Type"] === "/Annot" || typeof v["/Subtype"] === "string")) {
      if (["/Highlight", "/Underline", "/StrikeOut", "/Text", "/Ink", "/Stamp"].includes(String(v["/Subtype"]))) {
        found.push(v);
      }
    }
  }
  return found;
}

describe("Phase 2 Cluster 1 — Editor, Annotate & Level 1 Text Replace golden tests", () => {
  it("verifies Phase 2 Cluster 1 fixture manifest SHA-256 checksums", () => {
    const check = verifyPhase2FixtureChecksums();
    expect(check.count).toBeGreaterThanOrEqual(5);
    expect(check.errors).toEqual([]);
    expect(check.ok).toBe(true);
  });

  it("edit.editor renders all object types, preserves Vietnamese diacritics, and leaves untouched page 2 at 0 pixel diff", async () => {
    const store = new MemoryFileStore();
    const orig = loadPhase2Fixture("vn_editor_3p.pdf");
    const pngBytes = loadPhase1Fixture("logo_sample.png");
    const pngDataUrl = `data:image/png;base64,${Buffer.from(pngBytes).toString("base64")}`;
    const file = await store.put("vn_editor_3p.pdf", "application/pdf", orig);

    const objects: EditorObject[] = [
      {
        id: "t1",
        type: "text",
        pageNumber: 1,
        zIndex: 0,
        x: 50,
        y: 220,
        width: 360,
        height: 28,
        rotation: 0,
        opacity: 1,
        text: "Bổ sung tiếng Việt: ặ ữ ỳ ẵ Đ đ ế ộ ử",
        fontFamily: "be-vietnam-pro",
        fontSize: 14,
        bold: true,
        color: "#1C1917",
      },
      {
        id: "r1",
        type: "rect",
        pageNumber: 1,
        zIndex: 1,
        x: 50,
        y: 270,
        width: 120,
        height: 60,
        rotation: 35,
        opacity: 0.9,
        strokeColor: "#D97757",
        fillColor: "#FAF3E0",
        strokeWidth: 2,
      },
      {
        id: "c1",
        type: "circle",
        pageNumber: 1,
        zIndex: 2,
        x: 220,
        y: 270,
        width: 90,
        height: 60,
        rotation: 20,
        opacity: 0.85,
        strokeColor: "#2563EB",
        strokeWidth: 2,
      },
      {
        id: "l1",
        type: "line",
        pageNumber: 1,
        zIndex: 3,
        x: 50,
        y: 380,
        width: 140,
        height: 10,
        rotation: -10,
        opacity: 1,
        strokeColor: "#1C1917",
        strokeWidth: 2,
      },
      {
        id: "a1",
        type: "arrow",
        pageNumber: 1,
        zIndex: 4,
        x: 220,
        y: 380,
        width: 140,
        height: 0,
        rotation: -25,
        opacity: 1,
        strokeColor: "#D97757",
        strokeWidth: 2.5,
        headSize: 12,
      },
      {
        id: "f1",
        type: "freehand",
        pageNumber: 1,
        zIndex: 5,
        x: 50,
        y: 430,
        width: 80,
        height: 20,
        rotation: 0,
        opacity: 1,
        points: [
          { x: 50, y: 440 },
          { x: 75, y: 430 },
          { x: 105, y: 450 },
          { x: 130, y: 435 },
        ],
        strokeColor: "#15803D",
        strokeWidth: 2,
      },
      {
        id: "h1",
        type: "highlight",
        pageNumber: 1,
        zIndex: 6,
        x: 48,
        y: 112,
        width: 220,
        height: 18,
        rotation: 0,
        opacity: 0.35,
        color: "#FACC15",
      },
      {
        id: "u1",
        type: "underline",
        pageNumber: 1,
        zIndex: 7,
        x: 48,
        y: 140,
        width: 220,
        height: 14,
        rotation: 0,
        opacity: 1,
        color: "#2563EB",
        strokeWidth: 1.5,
      },
      {
        id: "s1",
        type: "strikeout",
        pageNumber: 1,
        zIndex: 8,
        x: 48,
        y: 162,
        width: 200,
        height: 14,
        rotation: 0,
        opacity: 1,
        color: "#DC2626",
        strokeWidth: 1.5,
      },
      {
        id: "n1",
        type: "note",
        pageNumber: 1,
        zIndex: 9,
        x: 420,
        y: 260,
        width: 120,
        height: 44,
        rotation: 0,
        opacity: 0.95,
        text: "Kiểm tra điều khoản 1",
        color: "#FEF08A",
        author: "FILEdit",
      },
      {
        id: "st1",
        type: "stamp",
        pageNumber: 3,
        zIndex: 0,
        x: 360,
        y: 120,
        width: 140,
        height: 44,
        rotation: 0,
        opacity: 0.9,
        preset: "approved",
        customLabel: "",
        color: "#15803D",
      },
      {
        id: "st2",
        type: "stamp",
        pageNumber: 3,
        zIndex: 2,
        x: 360,
        y: 200,
        width: 140,
        height: 44,
        rotation: -14,
        opacity: 0.9,
        preset: "confidential",
        customLabel: "",
        color: "#B91C1C",
      },
      {
        id: "img1",
        type: "image",
        pageNumber: 3,
        zIndex: 1,
        x: 60,
        y: 240,
        width: 100,
        height: 100,
        rotation: 10,
        opacity: 1,
        dataUrl: pngDataUrl,
        alt: "logo.png",
      },
    ];

    const res = await editEditorPlugin.run(makeCtx(store), [file], {
      editorSpecJson: serializeEditorObjects(objects),
      fontFamily: "be-vietnam-pro",
      quickText: "",
      quickPage: 1,
    });

    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 3);
    expectTextContains(out, "ặ ữ ỳ ẵ Đ đ ế ộ ử");
    expectTextContains(out, "Đã duyệt");

    // Page 1 must visually differ (edited), Page 2 MUST be 100% pixel-identical (0 diff!)
    const origP2 = renderPdfPageViaPdftoppm(orig, 2, 96);
    const outP2 = renderPdfPageViaPdftoppm(out, 2, 96);
    const diffP2 = await expectPixelMatch(outP2, origP2, 0, 0.05);
    expect(diffP2.diffPixels).toBe(0);

    const origP1 = renderPdfPageViaPdftoppm(orig, 1, 72);
    const outP1 = renderPdfPageViaPdftoppm(out, 1, 72);
    await expect(expectPixelMatch(outP1, origP1, 0.001, 0.05)).rejects.toThrow(/Pixel diff/);
  });

  it("edit.editor rejects fake PDF with invalid magic bytes", async () => {
    const store = new MemoryFileStore();
    const fake = await store.put("fake.pdf", "application/pdf", loadPhase2Fixture("fake_editor_invalid.pdf"));
    await expect(
      editEditorPlugin.run(makeCtx(store), [fake], {
        editorSpecJson: "[]",
        fontFamily: "be-vietnam-pro",
        quickText: "Test",
        quickPage: 1,
      })
    ).rejects.toThrow();
  });

  it("edit.annotate creates standard ISO Highlight, Text Note, Ink, and Stamp annotations and preserves page 2", async () => {
    const store = new MemoryFileStore();
    const orig = loadPhase2Fixture("vn_annotate_contract_2p.pdf");
    const file = await store.put("contract.pdf", "application/pdf", orig);

    const spec = [
      {
        type: "highlight",
        pageNumber: 1,
        targetText: "Thanh toán đúng hạn",
        contents: "Cần xác nhận thời hạn",
        author: "Kiểm toán viên",
        color: "#FACC15",
        opacity: 0.45,
      },
      {
        type: "text-note",
        pageNumber: 1,
        x: 490,
        y: 110,
        contents: "Lưu ý bảo mật hồ sơ ặ ữ ỳ ẵ Đ đ",
        author: "FILEdit",
        color: "#FEF08A",
      },
      {
        type: "ink",
        pageNumber: 1,
        color: "#D97757",
        opacity: 0.9,
        contents: "Chữ ký nháp",
        inkPoints: [
          [
            { x: 60, y: 240 },
            { x: 95, y: 225 },
            { x: 140, y: 255 },
            { x: 185, y: 230 },
          ],
        ],
      },
      {
        type: "stamp",
        pageNumber: 1,
        x: 360,
        y: 220,
        width: 140,
        height: 44,
        stampName: "Approved",
        stampLabel: "Đã duyệt",
        color: "#15803D",
        opacity: 0.95,
      },
    ];

    const res = await editAnnotatePlugin.run(makeCtx(store), [file], {
      annotationType: "highlight",
      pageNumber: 1,
      targetText: "",
      contents: "",
      author: "FILEdit",
      stampName: "Approved",
      stampLabel: "Đã duyệt",
      color: "#F59E0B",
      opacity: 0.45,
      x: 50,
      y: 100,
      width: 180,
      height: 24,
      annotationsJson: JSON.stringify(spec),
    });

    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 2);

    const annots = collectAnnotDicts(getPdfJson(out));
    const subtypes = annots.map((a) => String(a["/Subtype"]));
    expect(subtypes).toContain("/Highlight");
    expect(subtypes).toContain("/Text");
    expect(subtypes).toContain("/Ink");
    expect(subtypes).toContain("/Stamp");

    const hl = annots.find((a) => a["/Subtype"] === "/Highlight");
    expect(Array.isArray(hl?.["/QuadPoints"])).toBe(true);
    const ink = annots.find((a) => a["/Subtype"] === "/Ink");
    expect(Array.isArray(ink?.["/InkList"])).toBe(true);
    const stamp = annots.find((a) => a["/Subtype"] === "/Stamp");
    expect(stamp?.["/Name"]).toBe("/Approved");
    expect(stamp?.["/AP"]).toBeTruthy();

    // Untouched page 2 stays 0 pixel diff
    const diffP2 = await expectPixelMatch(
      renderPdfPageViaPdftoppm(out, 2, 96),
      renderPdfPageViaPdftoppm(orig, 2, 96),
      0,
      0.05
    );
    expect(diffP2.diffPixels).toBe(0);
  });

  it("edit.text-replace samples tinted cream background color, replaces Vietnamese text, and keeps page 2 untouched", async () => {
    const store = new MemoryFileStore();
    const orig = loadPhase2Fixture("vn_text_replace_tinted.pdf");
    const file = await store.put("tinted.pdf", "application/pdf", orig);

    const res1 = await editTextReplacePlugin.run(makeCtx(store), [file], {
      findText: "Tổng cộng: 10.000.000 đ",
      replaceText: "Tổng cộng: 12.500.000 đ",
      caseSensitive: false,
      pageRange: "all",
      fontFamily: "be-vietnam-pro",
      textColor: "#1C1917",
      fitWidth: true,
    });

    const sampled = (
      res1.metadata?.sampledBackgrounds as Array<{ pageNumber: number; hex: string }> | undefined
    )?.[0];
    expect(sampled).toBeTruthy();
    // Must sample warm cream (~#faf3e0), NOT blind pure white (#ffffff)
    expect(sampled!.hex.toLowerCase()).not.toBe("#ffffff");
    const r = Number.parseInt(sampled!.hex.slice(1, 3), 16);
    const g = Number.parseInt(sampled!.hex.slice(3, 5), 16);
    const b = Number.parseInt(sampled!.hex.slice(5, 7), 16);
    expect(Math.abs(r - 250)).toBeLessThan(20);
    expect(Math.abs(g - 243)).toBeLessThan(20);
    expect(Math.abs(b - 224)).toBeLessThan(20);

    const out = await store.getBytes(res1.outputs[0]!);
    expectValidPdf(out);
    // Verify replaced text is present in PDF content stream & rendered pixels changed on page 1
    expectTextContains(out, "12.500.000");

    const origP1 = renderPdfPageViaPdftoppm(orig, 1, 96);
    const outP1 = renderPdfPageViaPdftoppm(out, 1, 96);
    await expect(expectPixelMatch(outP1, origP1, 0.001, 0.05)).rejects.toThrow(/Pixel diff/);

    const diffP2 = await expectPixelMatch(
      renderPdfPageViaPdftoppm(out, 2, 96),
      renderPdfPageViaPdftoppm(orig, 2, 96),
      0,
      0.05
    );
    expect(diffP2.diffPixels).toBe(0);
  });
});
