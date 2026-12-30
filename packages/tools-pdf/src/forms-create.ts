import {
  PDFDocument,
  PDFName,
  PDFString,
  rgb,
} from "pdf-lib";
import QRCode from "qrcode";
import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  formsCreateOptionsSchema,
  formsCreateToolDescriptor,
  type FormsCreateOptions,
} from "./forms-create.meta";
import { checkAborted, embedVietnameseFontFamily, sanitizeBaseName } from "./shared";

export { formsCreateOptionsSchema, type FormsCreateOptions } from "./forms-create.meta";

const formFieldDefSchema = z.object({
  name: z.string().min(1),
  label: z.string().default(""),
  type: z.enum(["text", "checkbox", "radio", "dropdown", "button", "signature", "barcode"]),
  pageNumber: z.number().int().min(1).default(1),
  x: z.number().default(180),
  y: z.number().default(120),
  width: z.number().default(200),
  height: z.number().default(24),
  defaultValue: z.string().optional(),
  options: z.array(z.string()).optional(),
  format: z.enum(["none", "date", "currency", "percent", "postal", "phone", "email"]).default("none"),
  required: z.boolean().default(false),
  min: z.number().optional(),
  max: z.number().optional(),
  pattern: z.string().optional(),
  calc: z
    .object({
      op: z.enum(["sum", "product", "avg"]),
      fields: z.array(z.string().min(1)).min(1),
    })
    .optional(),
});

type FormFieldDef = z.infer<typeof formFieldDefSchema>;

const DEFAULT_TEMPLATE_FIELDS: FormFieldDef[] = [
  { name: "customerName", label: "Khách hàng", type: "text", pageNumber: 1, x: 180, y: 120, width: 260, height: 24, defaultValue: "Công ty ABC", format: "none", required: true },
  { name: "email", label: "Email", type: "text", pageNumber: 1, x: 180, y: 160, width: 260, height: 24, defaultValue: "billing@abc.vn", format: "email", required: true },
  { name: "qty", label: "Số lượng", type: "text", pageNumber: 1, x: 180, y: 205, width: 120, height: 24, defaultValue: "3", format: "none", required: true, min: 1 },
  { name: "unitPrice", label: "Đơn giá", type: "text", pageNumber: 1, x: 180, y: 245, width: 120, height: 24, defaultValue: "349000", format: "currency", required: true },
  { name: "total", label: "Thành tiền (Auto-Calc)", type: "text", pageNumber: 1, x: 180, y: 285, width: 160, height: 24, format: "currency", required: false, calc: { op: "product", fields: ["qty", "unitPrice"] } },
  { name: "approved", label: "Đã duyệt", type: "checkbox", pageNumber: 1, x: 180, y: 330, width: 18, height: 18, format: "none", required: false },
  { name: "cycle", label: "Chu kỳ", type: "dropdown", pageNumber: 1, x: 180, y: 370, width: 160, height: 24, options: ["1 Tháng", "3 Tháng", "1 Năm"], defaultValue: "1 Năm", format: "none", required: false },
  { name: "planRadio", label: "Gói", type: "radio", pageNumber: 1, x: 180, y: 410, width: 18, height: 18, options: ["Free", "Pro"], format: "none", required: false },
  { name: "submitBtn", label: "Gửi biểu mẫu", type: "button", pageNumber: 1, x: 180, y: 455, width: 130, height: 28, format: "none", required: false },
  { name: "signerSig", label: "Chữ ký", type: "signature", pageNumber: 1, x: 180, y: 500, width: 220, height: 56, format: "none", required: false },
  { name: "orderBarcode", label: "Mã QR/Barcode", type: "barcode", pageNumber: 1, x: 430, y: 470, width: 90, height: 90, defaultValue: "FILEDIT-2026-001", format: "none", required: false },
];

function formatJsFor(fmt: FormFieldDef["format"]): string | null {
  switch (fmt) {
    case "date":
      return `AFDate_FormatEx("dd/mm/yyyy");`;
    case "currency":
      return `AFNumber_Format(0, 0, 0, 0, "đ", false);`;
    case "percent":
      return `AFPercent_Format(2, 0);`;
    case "postal":
      return `AFSpecial_Format(0);`;
    case "phone":
      return `AFSpecial_Format(2);`;
    case "email":
      return `if(event.value && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(event.value)){event.rc=false;}`;
    default:
      return null;
  }
}

export const formsCreatePlugin = defineTool<FormsCreateOptions>({
  manifest: formsCreateToolDescriptor.manifest,
  options: formsCreateOptionsSchema,
  defaultOptions: formsCreateToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = formsCreateOptionsSchema.parse(rawOptions);
    checkAborted(ctx.signal);

    let pdfDoc: PDFDocument;
    let outBase = "form_created";
    if (input[0]) {
      const bytes = await ctx.files.getBytes(input[0]);
      const check = validateFileInput(bytes, ["application/pdf"], input[0].mime);
      if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
      pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
      outBase = `form_${sanitizeBaseName(input[0].name)}`;
    } else {
      pdfDoc = await PDFDocument.create();
      pdfDoc.addPage([595.28, 841.89]);
    }

    const defs: FormFieldDef[] = opts.fieldsJson.trim()
      ? z.array(formFieldDefSchema).min(1).parse(JSON.parse(opts.fieldsJson))
      : DEFAULT_TEMPLATE_FIELDS;

    const { regular, bold } = await embedVietnameseFontFamily(pdfDoc, "be-vietnam-pro", { subset: true });
    const form = pdfDoc.getForm();
    const numericDefaults = new Map<string, number>();
    for (const d of defs) {
      if (d.calc) continue;
      const raw = String(d.defaultValue ?? "").trim();
      if (!raw) continue;
      const n = Number(raw.replace(/[^0-9.-]/g, ""));
      if (!Number.isNaN(n)) {
        numericDefaults.set(d.name, n);
      }
    }

    // Resolve chained auto-calc formulas iteratively (e.g., total = PRD(qty, unitPrice), grandTotal = SUM(total, shippingFee))
    const computedFormulaValues = new Map<string, number>();
    const formulaDefs = defs.filter((d) => Boolean(d.calc));
    for (let pass = 0; pass < Math.max(1, formulaDefs.length); pass++) {
      let changed = false;
      for (const d of formulaDefs) {
        if (!d.calc) continue;
        const vals = d.calc.fields.map((fn) => numericDefaults.get(fn) ?? 0);
        const rawComputed =
          d.calc.op === "sum"
            ? vals.reduce((a, b) => a + b, 0)
            : d.calc.op === "product"
              ? vals.reduce((a, b) => a * b, 1)
              : vals.length > 0
                ? vals.reduce((a, b) => a + b, 0) / vals.length
                : 0;
        const computed = Number(rawComputed.toFixed(2));
        if (numericDefaults.get(d.name) !== computed) {
          numericDefaults.set(d.name, computed);
          computedFormulaValues.set(d.name, computed);
          changed = true;
        } else if (!computedFormulaValues.has(d.name)) {
          computedFormulaValues.set(d.name, computed);
        }
      }
      if (!changed) break;
    }

    const p0 = pdfDoc.getPage(0);
    if (!input[0]) {
      p0.drawText(opts.title, { x: 50, y: p0.getHeight() - 62, size: 18, font: bold, color: rgb(0.11, 0.1, 0.09) });
    }

    const createdFields: Array<{ name: string; type: string; calcFormula?: string }> = [];

    for (const def of defs) {
      const page = pdfDoc.getPage(Math.min(Math.max(0, def.pageNumber - 1), pdfDoc.getPageCount() - 1));
      const pdfY = page.getHeight() - def.y - def.height;

      if (def.label) {
        page.drawText(def.label + (def.required ? " *" : ""), {
          x: Math.max(36, def.x - 130),
          y: pdfY + Math.max(4, def.height * 0.3),
          size: 11,
          font: regular,
          color: rgb(0.18, 0.17, 0.16),
        });
      }

      if (def.type === "text") {
        const tf = form.createTextField(def.name);
        if (def.required) tf.enableRequired();
        let initialVal = def.defaultValue ?? "";
        let calcFormula: string | undefined;

        if (def.calc) {
          const computed = computedFormulaValues.get(def.name) ?? numericDefaults.get(def.name) ?? 0;
          initialVal = String(Number(computed.toFixed(2)));
          calcFormula = `${def.calc.op}(${def.calc.fields.join(",")})`;
          const jsCode =
            def.calc.op === "sum"
              ? `AFSimple_Calculate("SUM", ${JSON.stringify(def.calc.fields)});`
              : def.calc.op === "product"
                ? `AFSimple_Calculate("PRD", ${JSON.stringify(def.calc.fields)});`
                : `AFSimple_Calculate("AVG", ${JSON.stringify(def.calc.fields)});`;
          const aa = pdfDoc.context.obj({
            C: pdfDoc.context.obj({ S: PDFName.of("JavaScript"), JS: PDFString.of(jsCode) }),
          });
          tf.acroField.dict.set(PDFName.of("AA"), aa);
          tf.enableReadOnly();
        } else {
          const fmtJs = formatJsFor(def.format);
          if (fmtJs) {
            tf.acroField.dict.set(
              PDFName.of("AA"),
              pdfDoc.context.obj({
                F: pdfDoc.context.obj({ S: PDFName.of("JavaScript"), JS: PDFString.of(fmtJs) }),
              })
            );
          }
        }

        if (initialVal) tf.setText(initialVal);
        tf.addToPage(page, { x: def.x, y: pdfY, width: def.width, height: def.height, font: regular });
        try {
          tf.updateAppearances(regular);
        } catch {
          // ignore
        }
        createdFields.push({ name: def.name, type: def.type, calcFormula });
      } else if (def.type === "checkbox") {
        const cb = form.createCheckBox(def.name);
        if (def.defaultValue === "true" || def.defaultValue === "1") cb.check();
        cb.addToPage(page, { x: def.x, y: pdfY, width: def.width, height: def.height });
        createdFields.push({ name: def.name, type: def.type });
      } else if (def.type === "radio") {
        const rg = form.createRadioGroup(def.name);
        const options = def.options && def.options.length > 0 ? def.options : ["A", "B"];
        options.forEach((opt, i) => {
          rg.addOptionToPage(opt, page, { x: def.x + i * 70, y: pdfY, width: def.width, height: def.height });
          page.drawText(opt, { x: def.x + i * 70 + def.width + 6, y: pdfY + 4, size: 10, font: regular });
        });
        createdFields.push({ name: def.name, type: def.type });
      } else if (def.type === "dropdown") {
        const dd = form.createDropdown(def.name);
        const options = def.options && def.options.length > 0 ? def.options : ["Option 1", "Option 2"];
        dd.addOptions(options);
        if (def.defaultValue && options.includes(def.defaultValue)) dd.select(def.defaultValue);
        dd.addToPage(page, { x: def.x, y: pdfY, width: def.width, height: def.height, font: regular });
        createdFields.push({ name: def.name, type: def.type });
      } else if (def.type === "button") {
        const btn = form.createButton(def.name);
        btn.addToPage(def.label || "Gửi", page, { x: def.x, y: pdfY, width: def.width, height: def.height, font: bold });
        createdFields.push({ name: def.name, type: def.type });
      } else if (def.type === "signature") {
        const sigField = form.createTextField(def.name);
        sigField.acroField.dict.set(PDFName.of("FT"), PDFName.of("Sig"));
        sigField.addToPage(page, { x: def.x, y: pdfY, width: def.width, height: def.height, borderWidth: 1, borderColor: rgb(0.85, 0.47, 0.34), font: regular });
        page.drawText("Ký tên tại đây", { x: def.x + 8, y: pdfY + def.height / 2 - 4, size: 9, font: regular, color: rgb(0.55, 0.5, 0.45) });
        createdFields.push({ name: def.name, type: def.type });
      } else if (def.type === "barcode") {
        const value = def.defaultValue || def.name;
        const qrPngUrl = await QRCode.toDataURL(value, { width: 220, margin: 1 });
        const b64 = qrPngUrl.slice(qrPngUrl.indexOf(",") + 1);
        const pngBytes =
          typeof Buffer !== "undefined"
            ? new Uint8Array(Buffer.from(b64, "base64"))
            : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const img = await pdfDoc.embedPng(pngBytes);
        page.drawImage(img, { x: def.x, y: pdfY, width: def.width, height: def.height });
        const backing = form.createTextField(def.name);
        backing.setText(value);
        backing.enableReadOnly();
        backing.addToPage(page, { x: def.x, y: pdfY - 14, width: def.width, height: 12, font: regular });
        createdFields.push({ name: def.name, type: def.type });
      }
    }

    form.updateFieldAppearances(regular);
    const outBytes = await pdfDoc.save({ useObjectStreams: true, updateFieldAppearances: false });
    const ref = await ctx.files.put(`${outBase}.pdf`, "application/pdf", outBytes);

    return {
      outputs: [ref],
      summary: {
        vi: `Đã tạo biểu mẫu gồm ${createdFields.length} trường AcroForm (hỗ trợ Barcode & Auto-Calculate).`,
        en: `Created ${createdFields.length} AcroForm field(s) (with Barcode & Auto-Calculate support).`,
      },
      metadata: {
        kind: "forms.create",
        fieldCount: createdFields.length,
        fields: createdFields,
      },
    };
  },
});
