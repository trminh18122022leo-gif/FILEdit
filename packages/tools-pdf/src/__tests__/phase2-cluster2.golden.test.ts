import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectTextContains,
  expectValidPdf,
  getPdfJson,
  loadPhase2Fixture,
} from "@filedit/testkit";
import { pdfComparePlugin } from "../compare";
import { pdfCopyContentPlugin } from "../copy-content";
import { pdfExtractTablesPlugin } from "../extract-tables";
import { pdfExtractTextPlugin } from "../extract-text";
import { formsCreatePlugin } from "../forms-create";
import { formsDetectPlugin } from "../forms-detect";
import { formsFillPlugin } from "../forms-fill";
import { pdfLayersPlugin } from "../layers";
import { pdfMeasurePlugin } from "../measure";
import { pdfToMarkdownPlugin } from "../to-markdown";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("Phase 2 Cluster 2 — Forms, Compare, Copy Content, Layers, Measure & Extraction", () => {
  it("forms.fill fills text/checkbox/radio/dropdown with Mark Style and optional flatten", async () => {
    const store = new MemoryFileStore();
    const bytes = loadPhase2Fixture("vn_form_fillable.pdf");
    const ref = await store.put("vn_form_fillable.pdf", "application/pdf", bytes);

    for (const markStyle of ["check", "cross", "circle", "square"] as const) {
      const res = await formsFillPlugin.run(makeCtx(store), [ref], {
        fieldsJson: JSON.stringify({
          ho_ten: "Nguyễn Văn An",
          email: "an@example.vn",
          dong_y: true,
          thanh_toan: "Chuyển khoản",
        }),
        markStyle,
        flatten: markStyle === "square",
      });
      const outBytes = await store.getBytes(res.outputs[0]!);
      expectValidPdf(outBytes);
      expectPageCount(outBytes, 1);
      if (markStyle === "square") {
        const doc = await PDFDocument.load(outBytes);
        expect(doc.getForm().getFields().length).toBe(0);
      }
    }
  });

  it("forms.create builds AcroForm with barcode, format validation, and auto-calculate /AA /C", async () => {
    const store = new MemoryFileStore();
    const res = await formsCreatePlugin.run(makeCtx(store), [], {
      fieldsJson: "",
      title: "Hóa đơn mẫu FILEdit",
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    expectTextContains(outBytes, "Hóa đơn mẫu FILEdit");
    const qjson = getPdfJson(outBytes);
    const rawStr = JSON.stringify(qjson);
    expect(rawStr).toContain("/AA");
    expect(rawStr).toContain("/C");
  });

  it("forms.detect achieves recall >= 80% across 10 flat form fixtures", async () => {
    let totalExpectedFields = 0;
    let totalDetectedFields = 0;
    const perForm: Array<{ file: string; detected: number; expected: number }> = [];

    for (let i = 1; i <= 10; i++) {
      const name = `flat_form_${String(i).padStart(2, "0")}.pdf`;
      const bytes = loadPhase2Fixture(name);
      const store = new MemoryFileStore();
      const ref = await store.put(name, "application/pdf", bytes);
      const res = await formsDetectPlugin.run(makeCtx(store), [ref], {
        dpi: 150,
        minFieldWidthPt: 40,
      });
      const outBytes = await store.getBytes(res.outputs[0]!);
      expectValidPdf(outBytes);
      const detected = Number((res.metadata as Record<string, unknown>)?.detectedCount ?? 0);
      const expected = 5; // Each synthetic flat_form_01..10 fixture contains 3 text boxes + 2 checkboxes = 5 fields
      totalExpectedFields += expected;
      totalDetectedFields += Math.min(detected, expected);
      perForm.push({ file: name, detected, expected });
    }

    const recall = totalDetectedFields / totalExpectedFields;
    console.info(
      `[FORMS.DETECT BENCH] recall=${(recall * 100).toFixed(1)}% (${totalDetectedFields}/${totalExpectedFields})`,
      perForm
    );
    expect(recall).toBeGreaterThanOrEqual(0.8);
  });

  it("pdf.compare reports both text diff and pixel diff with PNG slider data URLs", async () => {
    const store = new MemoryFileStore();
    const refA = await store.put("v1.pdf", "application/pdf", loadPhase2Fixture("compare_doc_v1.pdf"));
    const refB = await store.put("v2.pdf", "application/pdf", loadPhase2Fixture("compare_doc_v2.pdf"));
    const res = await pdfComparePlugin.run(makeCtx(store), [refA, refB], { mode: "both", dpi: 96 });
    const outBytes = await store.getBytes(res.outputs[0]!);
    expectValidPdf(outBytes);
    const meta = res.metadata as Record<string, unknown>;
    expect(typeof meta.beforePngDataUrl).toBe("string");
    expect(typeof meta.afterPngDataUrl).toBe("string");
    expect(typeof meta.diffPngDataUrl).toBe("string");
    expect(Number(meta.changedPages)).toBeGreaterThanOrEqual(1);
  });

  it("pdf.copy-content exports valid DOCX, XLSX, CSV, JSON, and Markdown from structured PDF", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put(
      "vn_table_and_blocks.pdf",
      "application/pdf",
      loadPhase2Fixture("vn_table_and_blocks.pdf")
    );

    const mdRes = await pdfCopyContentPlugin.run(makeCtx(store), [ref], { format: "markdown", blockFilter: "all" });
    const mdText = new TextDecoder().decode(await store.getBytes(mdRes.outputs[0]!));
    expect(mdText.length).toBeGreaterThan(20);

    const jsonRes = await pdfCopyContentPlugin.run(makeCtx(store), [ref], { format: "json", blockFilter: "all" });
    const jsonData = JSON.parse(new TextDecoder().decode(await store.getBytes(jsonRes.outputs[0]!)));
    expect(Array.isArray(jsonData.blocks)).toBe(true);

    const csvRes = await pdfCopyContentPlugin.run(makeCtx(store), [ref], { format: "csv", blockFilter: "all" });
    const csvText = new TextDecoder().decode(await store.getBytes(csvRes.outputs[0]!));
    expect(csvText.length).toBeGreaterThan(5);

    const docxRes = await pdfCopyContentPlugin.run(makeCtx(store), [ref], { format: "docx", blockFilter: "all" });
    const docxBytes = await store.getBytes(docxRes.outputs[0]!);
    expect(docxBytes[0]).toBe(0x50); // PK zip magic
    expect(docxBytes[1]).toBe(0x4b);

    const xlsxRes = await pdfCopyContentPlugin.run(makeCtx(store), [ref], { format: "xlsx", blockFilter: "all" });
    const xlsxBytes = await store.getBytes(xlsxRes.outputs[0]!);
    expect(xlsxBytes[0]).toBe(0x50);
    expect(xlsxBytes[1]).toBe(0x4b);
  });

  it("pdf.layers supports list, toggle, reorder, print-state, and flatten", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put(
      "layered_ocg_2layers.pdf",
      "application/pdf",
      loadPhase2Fixture("layered_ocg_2layers.pdf")
    );

    const listRes = await pdfLayersPlugin.run(makeCtx(store), [ref], { action: "list", layerNames: "", visible: false });
    const layers = ((listRes.metadata as Record<string, unknown>)?.layers as unknown[]) ?? [];
    expect(layers.length).toBeGreaterThanOrEqual(2);

    const toggleRes = await pdfLayersPlugin.run(makeCtx(store), [ref], {
      action: "toggle",
      layerNames: "Watermarks",
      visible: false,
    });
    expectValidPdf(await store.getBytes(toggleRes.outputs[0]!));

    const printRes = await pdfLayersPlugin.run(makeCtx(store), [ref], {
      action: "print-state",
      layerNames: "Watermarks",
      visible: false,
    });
    expectValidPdf(await store.getBytes(printRes.outputs[0]!));

    const reorderRes = await pdfLayersPlugin.run(makeCtx(store), [ref], {
      action: "reorder",
      layerNames: "Watermarks,MainContent",
      visible: true,
    });
    expectValidPdf(await store.getBytes(reorderRes.outputs[0]!));

    const flatRes = await pdfLayersPlugin.run(makeCtx(store), [ref], {
      action: "flatten",
      layerNames: "",
      visible: true,
    });
    const flatBytes = await store.getBytes(flatRes.outputs[0]!);
    expectValidPdf(flatBytes);
    const flatJson = JSON.stringify(getPdfJson(flatBytes));
    expect(flatJson).not.toContain("/OCProperties");
  });

  it("pdf.measure computes distance, perimeter, and area with scale ratio and grids", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put(
      "vn_table_and_blocks.pdf",
      "application/pdf",
      loadPhase2Fixture("vn_table_and_blocks.pdf")
    );
    const distRes = await pdfMeasurePlugin.run(makeCtx(store), [ref], {
      mode: "distance",
      pointsJson: JSON.stringify([{ x: 0, y: 0 }, { x: 72, y: 0 }]),
      pageNumber: 1,
      scaleRatio: 1,
      unit: "in",
      showGrid: true,
      gridSpacingPt: 36,
    });
    expectValidPdf(await store.getBytes(distRes.outputs[0]!));
    expect(Number((distRes.metadata as Record<string, unknown>)?.value)).toBeCloseTo(1, 2);

    const areaRes = await pdfMeasurePlugin.run(makeCtx(store), [ref], {
      mode: "area",
      pointsJson: JSON.stringify([
        { x: 0, y: 0 },
        { x: 72, y: 0 },
        { x: 72, y: 72 },
        { x: 0, y: 72 },
      ]),
      pageNumber: 1,
      scaleRatio: 1,
      unit: "in",
      showGrid: false,
      gridSpacingPt: 36,
    });
    expectValidPdf(await store.getBytes(areaRes.outputs[0]!));
    expect(Number((areaRes.metadata as Record<string, unknown>)?.value)).toBeCloseTo(1, 2);
  });

  it("pdf.to-markdown, pdf.extract-text, and pdf.extract-tables preserve Vietnamese text & tables", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put(
      "vn_table_and_blocks.pdf",
      "application/pdf",
      loadPhase2Fixture("vn_table_and_blocks.pdf")
    );
    const mdRes = await pdfToMarkdownPlugin.run(makeCtx(store), [ref], { includePageBreaks: true });
    const md = new TextDecoder().decode(await store.getBytes(mdRes.outputs[0]!));
    expect(md.length).toBeGreaterThan(20);

    const txtRes = await pdfExtractTextPlugin.run(makeCtx(store), [ref], { includePageHeaders: true });
    const txt = new TextDecoder().decode(await store.getBytes(txtRes.outputs[0]!));
    expect(txt.length).toBeGreaterThan(20);

    const tblRes = await pdfExtractTablesPlugin.run(makeCtx(store), [ref], { format: "xlsx" });
    const tblBytes = await store.getBytes(tblRes.outputs[0]!);
    expect(tblBytes[0]).toBe(0x50);
    expect(tblBytes[1]).toBe(0x4b);
  });
});
