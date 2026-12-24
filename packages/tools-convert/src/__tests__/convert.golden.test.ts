import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import {
  expectPageCount,
  expectTextContains,
  expectValidPdf,
  loadPhase1Fixture,
} from "@filedit/testkit";
import { img2pdfPlugin } from "../img2pdf";
import { md2pdfPlugin } from "../md2pdf";
import { pdf2imgPlugin } from "../pdf2img";
import { txt2pdfPlugin } from "../txt2pdf";
import { xps2pdfPlugin } from "../xps2pdf";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("packages/tools-convert golden tests", () => {
  it("convert.img2pdf combines mixed JPG/PNG/WEBP/SVG into 1 PDF and supports separate mode", async () => {
    const store = new MemoryFileStore();
    const jpg = await store.put("p1.jpg", "image/jpeg", loadPhase1Fixture("photo_1.jpg"));
    const png = await store.put("p3.png", "image/png", loadPhase1Fixture("photo_3.png"));
    const webp = await store.put("p4.webp", "image/webp", loadPhase1Fixture("photo_4.webp"));
    const svg = await store.put("d.svg", "image/svg+xml", loadPhase1Fixture("sample_diagram.svg"));

    const combined = await img2pdfPlugin.run(makeCtx(store), [jpg, png, webp, svg], {
      pageSize: "A4",
      orientation: "auto",
      marginMm: 8,
      combineFilesFirst: true,
    });
    expect(combined.outputs).toHaveLength(1);
    const out = await store.getBytes(combined.outputs[0]!);
    expectValidPdf(out);
    expectPageCount(out, 4);

    const separate = await img2pdfPlugin.run(makeCtx(store), [jpg, png], {
      pageSize: "fit",
      orientation: "auto",
      marginMm: 0,
      combineFilesFirst: false,
    });
    expect(separate.outputs).toHaveLength(2);
  });

  it("convert.pdf2img exports PNG, JPEG, WEBP and multi-page TIFF verified via sharp", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("doc.pdf", "application/pdf", loadPhase1Fixture("vn_3p_odd.pdf"));

    const pngRes = await pdf2imgPlugin.run(makeCtx(store), [f], {
      format: "png",
      dpi: 72,
      colorDepth: "8bit",
      quality: 0.9,
      pages: "1-2",
    });
    expect(pngRes.outputs).toHaveLength(2);
    const metaPng = await sharp(await store.getBytes(pngRes.outputs[0]!)).metadata();
    expect(metaPng.format).toBe("png");

    const webpRes = await pdf2imgPlugin.run(makeCtx(store), [f], {
      format: "webp",
      dpi: 72,
      colorDepth: "24bit",
      quality: 0.85,
      pages: "1",
    });
    const metaWebp = await sharp(await store.getBytes(webpRes.outputs[0]!)).metadata();
    expect(metaWebp.format).toBe("webp");

    const tiffRes = await pdf2imgPlugin.run(makeCtx(store), [f], {
      format: "tiff",
      dpi: 72,
      colorDepth: "24bit",
      quality: 0.9,
      pages: "",
    });
    expect(tiffRes.outputs).toHaveLength(1);
    const tiffBuf = await store.getBytes(tiffRes.outputs[0]!);
    const metaTiff = await sharp(Buffer.from(tiffBuf), { pages: -1 }).metadata();
    expect(metaTiff.format).toBe("tiff");
    expect(metaTiff.pages).toBe(3);
  });

  it("convert.xps2pdf converts XPS and OXPS preserving Vietnamese diacritics", async () => {
    const store = new MemoryFileStore();
    const xps = await store.put("vn.xps", "application/vnd.ms-xpsdocument", loadPhase1Fixture("sample_vietnamese.xps"));
    const resXps = await xps2pdfPlugin.run(makeCtx(store), [xps], {});
    const outXps = await store.getBytes(resXps.outputs[0]!);
    expectValidPdf(outXps);
    expectPageCount(outXps, 2);
    expectTextContains(outXps, "ặ ữ ỳ ẵ Đ đ");

    const oxps = await store.put("vn.oxps", "application/oxps", loadPhase1Fixture("sample_vietnamese.oxps"));
    const resOxps = await xps2pdfPlugin.run(makeCtx(store), [oxps], {});
    const outOxps = await store.getBytes(resOxps.outputs[0]!);
    expectValidPdf(outOxps);
    expectPageCount(outOxps, 2);
    expectTextContains(outOxps, "FILEdit XPS/OXPS");
  });

  it("convert.xps2pdf blocks both POSIX (/) and Windows (\\) Zip Slip payloads", async () => {
    const store = new MemoryFileStore();
    const posix = await store.put(
      "bad1.xps",
      "application/vnd.ms-xpsdocument",
      loadPhase1Fixture("malicious_zipslip_posix.xps")
    );
    await expect(xps2pdfPlugin.run(makeCtx(store), [posix], {})).rejects.toThrow(/Zip Slip|traversal/i);

    const win = await store.put(
      "bad2.xps",
      "application/vnd.ms-xpsdocument",
      loadPhase1Fixture("malicious_zipslip_win.xps")
    );
    await expect(xps2pdfPlugin.run(makeCtx(store), [win], {})).rejects.toThrow(/Zip Slip|traversal/i);
  });

  it("convert.txt2pdf handles UTF-8 Vietnamese (including BOM)", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("vn.txt", "text/plain", loadPhase1Fixture("sample_vietnamese_bom.txt"));
    const res = await txt2pdfPlugin.run(makeCtx(store), [f], {
      pageSize: "A4",
      fontSize: 11,
      lineHeight: 1.5,
      marginMm: 16,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectTextContains(out, "ặ ữ ỳ ẵ Đ đ");
  });

  it("convert.md2pdf renders headings, GFM table, code block, and Vietnamese text", async () => {
    const store = new MemoryFileStore();
    const f = await store.put("doc.md", "text/markdown", loadPhase1Fixture("sample_vietnamese.md"));
    const res = await md2pdfPlugin.run(makeCtx(store), [f], {
      pageSize: "A4",
      fontSize: 10.5,
      marginMm: 16,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expectValidPdf(out);
    expectTextContains(out, "Báo cáo Markdown Tiếng Việt");
    expectTextContains(out, "ặ ữ ỳ ẵ Đ đ");
    expectTextContains(out, "FILEdit Local-First");
    expectTextContains(out, "Ghép PDF");
  });
});
