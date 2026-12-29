import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFRadioGroup,
  PDFTextField,
  rgb,
} from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { formsFillOptionsSchema, formsFillToolDescriptor, type FormsFillOptions } from "./forms-fill.meta";
import { checkAborted, embedVietnameseFontFamily, sanitizeBaseName } from "./shared";

export { formsFillOptionsSchema, type FormsFillOptions } from "./forms-fill.meta";

function drawMarkSymbol(
  page: ReturnType<PDFDocument["getPage"]>,
  rect: { x: number; y: number; width: number; height: number },
  style: FormsFillOptions["markStyle"]
): void {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const r = Math.min(rect.width, rect.height) * 0.34;
  const col = rgb(0.11, 0.1, 0.09);

  // Clear interior cleanly
  page.drawRectangle({
    x: rect.x + 1.5,
    y: rect.y + 1.5,
    width: Math.max(1, rect.width - 3),
    height: Math.max(1, rect.height - 3),
    color: rgb(1, 1, 1),
  });

  if (style === "check") {
    page.drawLine({ start: { x: cx - r * 0.9, y: cy }, end: { x: cx - r * 0.2, y: cy - r * 0.75 }, thickness: 1.8, color: col });
    page.drawLine({ start: { x: cx - r * 0.2, y: cy - r * 0.75 }, end: { x: cx + r, y: cy + r * 0.85 }, thickness: 1.8, color: col });
  } else if (style === "cross") {
    page.drawLine({ start: { x: cx - r, y: cy - r }, end: { x: cx + r, y: cy + r }, thickness: 1.8, color: col });
    page.drawLine({ start: { x: cx - r, y: cy + r }, end: { x: cx + r, y: cy - r }, thickness: 1.8, color: col });
  } else if (style === "circle") {
    page.drawEllipse({ x: cx, y: cy, xScale: r * 0.85, yScale: r * 0.85, color: col });
  } else {
    page.drawRectangle({
      x: cx - r * 0.8,
      y: cy - r * 0.8,
      width: r * 1.6,
      height: r * 1.6,
      color: col,
    });
  }
}

export const formsFillPlugin = defineTool<FormsFillOptions>({
  manifest: formsFillToolDescriptor.manifest,
  options: formsFillOptionsSchema,
  defaultOptions: formsFillToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = formsFillOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF có biểu mẫu.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const values = (JSON.parse(opts.fieldsJson.trim() || "{}") ?? {}) as Record<string, unknown>;
    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const form = pdfDoc.getForm();
    const fields = form.getFields();
    const { regular } = await embedVietnameseFontFamily(pdfDoc, "be-vietnam-pro", { subset: true });

    const filledNames: string[] = [];
    const inventory: Array<{ name: string; type: string }> = [];

    for (const field of fields) {
      const name = field.getName();
      const typeName =
        field instanceof PDFTextField
          ? "text"
          : field instanceof PDFCheckBox
            ? "checkbox"
            : field instanceof PDFRadioGroup
              ? "radio"
              : field instanceof PDFDropdown
                ? "dropdown"
                : "other";
      inventory.push({ name, type: typeName });

      if (!(name in values)) continue;
      const val = values[name];

      if (field instanceof PDFTextField) {
        field.setText(String(val ?? ""));
        try {
          field.updateAppearances(regular);
        } catch {
          // keep default appearance if complex widget
        }
        filledNames.push(name);
      } else if (field instanceof PDFCheckBox) {
        const shouldCheck = val === true || val === "true" || val === "1" || val === "yes" || val === "on";
        if (shouldCheck) {
          field.check();
          if (opts.markStyle !== "check") {
            for (const widget of field.acroField.getWidgets()) {
              const pRef = widget.P();
              const page = pdfDoc.getPages().find((pg) => pg.ref === pRef) ?? pdfDoc.getPage(0);
              drawMarkSymbol(page, widget.getRectangle(), opts.markStyle);
            }
          }
        } else {
          field.uncheck();
        }
        filledNames.push(name);
      } else if (field instanceof PDFRadioGroup) {
        const strVal = String(val ?? "");
        const options = field.getOptions();
        if (options.includes(strVal)) {
          field.select(strVal);
          filledNames.push(name);
        }
      } else if (field instanceof PDFDropdown) {
        const strVal = String(val ?? "");
        if (strVal) {
          field.select(strVal);
          filledNames.push(name);
        }
      }
    }

    if (opts.flatten) {
      form.flatten();
    }

    const outBytes = await pdfDoc.save({ useObjectStreams: true });
    const outName = `filled_${sanitizeBaseName(file.name)}.pdf`;
    const ref = await ctx.files.put(outName, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã điền ${filledNames.length}/${fields.length} trường biểu mẫu (Mark: ${opts.markStyle}${opts.flatten ? ", đã làm phẳng" : ""}).`,
        en: `Filled ${filledNames.length}/${fields.length} form field(s) (mark: ${opts.markStyle}${opts.flatten ? ", flattened" : ""}).`,
      },
      metadata: {
        kind: "forms.fill",
        markStyle: opts.markStyle,
        flattened: opts.flatten,
        filledFields: filledNames,
        fields: inventory,
      },
    };
  },
});
