import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString, PDFHexString } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { pdfLayersOptionsSchema, pdfLayersToolDescriptor, type PdfLayersOptions } from "./layers.meta";
import { checkAborted, sanitizeBaseName } from "./shared";

export { pdfLayersOptionsSchema, type PdfLayersOptions } from "./layers.meta";

function readLayerName(dict: PDFDict): string {
  const n = dict.get(PDFName.of("Name"));
  if (n instanceof PDFHexString) return n.decodeText();
  if (n instanceof PDFString) return n.decodeText();
  return n ? n.toString().replace(/^\(|\)$/g, "") : "Layer";
}

export const pdfLayersPlugin = defineTool<PdfLayersOptions>({
  manifest: pdfLayersToolDescriptor.manifest,
  options: pdfLayersOptionsSchema,
  defaultOptions: pdfLayersToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = pdfLayersOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const ocProps = pdfDoc.catalog.lookup(PDFName.of("OCProperties"));
    const targetNames = opts.layerNames
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const layers: Array<{ name: string; visible: boolean; printState: string }> = [];

    if (ocProps instanceof PDFDict) {
      const ocgs = ocProps.lookup(PDFName.of("OCGs"));
      const def = ocProps.lookup(PDFName.of("D"));
      const ocgRefs = ocgs instanceof PDFArray ? ocgs.asArray() : [];
      const offSet = new Set<string>();
      if (def instanceof PDFDict) {
        const offArr = def.lookup(PDFName.of("OFF"));
        if (offArr instanceof PDFArray) {
          for (const r of offArr.asArray()) offSet.add(r.toString());
        }
      }

      const namedRefs = ocgRefs.map((ref) => {
        const dict = pdfDoc.context.lookup(ref);
        const name = dict instanceof PDFDict ? readLayerName(dict) : "Layer";
        let printState = "ON";
        if (dict instanceof PDFDict) {
          const usage = dict.lookup(PDFName.of("Usage"));
          if (usage instanceof PDFDict) {
            const pr = usage.lookup(PDFName.of("Print"));
            if (pr instanceof PDFDict) {
              const ps = pr.get(PDFName.of("PrintState"));
              if (ps) printState = ps.toString().replace(/^\//, "");
            }
          }
        }
        return { ref, dict, name, visible: !offSet.has(ref.toString()), printState };
      });

      if (opts.action === "toggle" && def instanceof PDFDict && targetNames.length > 0) {
        const onList = [];
        const offList = [];
        for (const item of namedRefs) {
          const hit = targetNames.includes(item.name);
          const nextVis = hit ? opts.visible : item.visible;
          item.visible = nextVis;
          if (nextVis) onList.push(item.ref);
          else offList.push(item.ref);
        }
        def.set(PDFName.of("ON"), pdfDoc.context.obj(onList));
        def.set(PDFName.of("OFF"), pdfDoc.context.obj(offList));
      } else if (opts.action === "reorder" && def instanceof PDFDict && targetNames.length > 0) {
        const ordered = [
          ...targetNames
            .map((tn) => namedRefs.find((n) => n.name === tn)?.ref)
            .filter((r): r is NonNullable<typeof r> => Boolean(r)),
          ...namedRefs.filter((n) => !targetNames.includes(n.name)).map((n) => n.ref),
        ];
        def.set(PDFName.of("Order"), pdfDoc.context.obj(ordered));
      } else if (opts.action === "print-state" && targetNames.length > 0) {
        for (const item of namedRefs) {
          if (targetNames.includes(item.name) && item.dict instanceof PDFDict) {
            item.printState = opts.visible ? "ON" : "OFF";
            item.dict.set(
              PDFName.of("Usage"),
              pdfDoc.context.obj({
                Print: { PrintState: PDFName.of(item.printState) },
              })
            );
          }
        }
      } else if (opts.action === "flatten") {
        pdfDoc.catalog.delete(PDFName.of("OCProperties"));
      }

      for (const n of namedRefs) {
        layers.push({ name: n.name, visible: n.visible, printState: n.printState });
      }
    }

    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const ref = await ctx.files.put(`layers_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi:
          opts.action === "flatten"
            ? `Đã làm phẳng ${layers.length} lớp OCG.`
            : `Tìm thấy ${layers.length} lớp OCG (thao tác: ${opts.action}).`,
        en:
          opts.action === "flatten"
            ? `Flattened ${layers.length} OCG layer(s).`
            : `Found ${layers.length} OCG layer(s) (action: ${opts.action}).`,
      },
      metadata: {
        kind: "pdf.layers",
        action: opts.action,
        layerCount: opts.action === "flatten" ? 0 : layers.length,
        layers,
      },
    };
  },
});
