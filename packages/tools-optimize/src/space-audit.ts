import { PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName } from "@filedit/tools-pdf/shared";
import {
  spaceAuditOptionsSchema,
  spaceAuditToolDescriptor,
  type SpaceAuditOptions,
} from "./space-audit.meta";

export { spaceAuditOptionsSchema, type SpaceAuditOptions } from "./space-audit.meta";

export const spaceAuditPdfPlugin = defineTool<SpaceAuditOptions>({
  manifest: spaceAuditToolDescriptor.manifest,
  options: spaceAuditOptionsSchema,
  defaultOptions: spaceAuditToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = spaceAuditOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const buckets = {
      images: 0,
      fonts: 0,
      streams: 0,
      metadata: 0,
      formsAndAnnots: 0,
      other: 0,
    };

    const referencedFontDescriptors = new Set<string>();
    const fontDescriptorRefs: Array<{ ref: ReturnType<typeof pdfDoc.context.enumerateIndirectObjects>[number][0]; dict: PDFDict }> = [];

    for (const pg of pdfDoc.getPages()) {
      const res = pg.node.lookup(PDFName.of("Resources"));
      if (res instanceof PDFDict) {
        const fonts = res.lookup(PDFName.of("Font"));
        if (fonts instanceof PDFDict) {
          for (const [, fVal] of fonts.entries()) {
            const fDict = pdfDoc.context.lookup(fVal);
            if (fDict instanceof PDFDict) {
              const fd = fDict.get(PDFName.of("FontDescriptor"));
              if (fd) referencedFontDescriptors.add(fd.toString());
            }
          }
        }
      }
    }

    for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
      const size = obj instanceof PDFRawStream ? obj.contents.byteLength : obj.toString().length;
      if (obj instanceof PDFRawStream) {
        const subtype = obj.dict.get(PDFName.of("Subtype"))?.toString();
        const type = obj.dict.get(PDFName.of("Type"))?.toString();
        if (subtype === "/Image") buckets.images += size;
        else if (subtype === "/XML" || type === "/Metadata") buckets.metadata += size;
        else if (obj.dict.get(PDFName.of("Length1")) || subtype === "/CIDFontType0C" || subtype === "/OpenType") buckets.fonts += size;
        else buckets.streams += size;
      } else if (obj instanceof PDFDict) {
        const type = obj.get(PDFName.of("Type"))?.toString();
        if (type === "/FontDescriptor") {
          buckets.fonts += size;
          fontDescriptorRefs.push({ ref, dict: obj });
        } else if (type === "/Annot" || obj.get(PDFName.of("FT"))) {
          buckets.formsAndAnnots += size;
        } else {
          buckets.other += size;
        }
      } else {
        buckets.other += size;
      }
    }

    let unembeddedFonts = 0;
    if (opts.unembedUnusedFonts) {
      for (const { ref, dict } of fontDescriptorRefs) {
        if (!referencedFontDescriptors.has(ref.toString())) {
          for (const k of ["FontFile", "FontFile2", "FontFile3"]) {
            if (dict.get(PDFName.of(k))) {
              dict.delete(PDFName.of(k));
              unembeddedFonts++;
            }
          }
        }
      }
    }

    const totalCategorized = Math.max(
      1,
      buckets.images + buckets.fonts + buckets.streams + buckets.metadata + buckets.formsAndAnnots + buckets.other
    );
    const breakdown = Object.entries(buckets).map(([category, b]) => ({
      category,
      bytes: b,
      mb: Number((b / (1024 * 1024)).toFixed(4)),
      percent: Number(((b / totalCategorized) * 100).toFixed(1)),
    }));

    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`audited_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Phân tích ${bytes.byteLength.toLocaleString("vi-VN")} B: ảnh ${breakdown[0]!.percent}%, font ${breakdown[1]!.percent}%${unembeddedFonts > 0 ? ` (đã gỡ ${unembeddedFonts} font thừa)` : ""}.`,
        en: `Audited ${bytes.byteLength} B: images ${breakdown[0]!.percent}%, fonts ${breakdown[1]!.percent}%${unembeddedFonts > 0 ? ` (unembedded ${unembeddedFonts})` : ""}.`,
      },
      metadata: {
        kind: "optimize.space-audit",
        fileBytes: bytes.byteLength,
        unembeddedFonts,
        breakdown,
      },
    };
  },
});
