import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { sanitizeBaseName } from "@filedit/tools-pdf/shared";
import { linearizeOptionsSchema, linearizeToolDescriptor, type LinearizeOptions } from "./linearize.meta";
import { runQpdf } from "./shared/qpdf";

export { linearizeOptionsSchema, type LinearizeOptions } from "./linearize.meta";

export const linearizePdfPlugin = defineTool<LinearizeOptions>({
  manifest: linearizeToolDescriptor.manifest,
  options: linearizeOptionsSchema,
  defaultOptions: linearizeToolDescriptor.defaultOptions,
  async run(ctx, input) {
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");

    const qpdfRes = await runQpdf(bytes, (inPath, outPath) => ["--linearize", inPath, outPath]);
    if (!qpdfRes.output || qpdfRes.output.byteLength === 0) {
      throw new Error(qpdfRes.stderr || `qpdf linearize thất bại (exit ${qpdfRes.exitCode}).`);
    }
    const outBytes = qpdfRes.output;
    const ref = await ctx.files.put(`linearized_${sanitizeBaseName(file.name)}.pdf`, "application/pdf", outBytes);
    return {
      outputs: [ref],
      summary: {
        vi: `Đã tuyến tính hóa PDF chuẩn Fast Web View (${(outBytes.byteLength / 1024).toFixed(1)} KB).`,
        en: `Linearized PDF for Fast Web View (${(outBytes.byteLength / 1024).toFixed(1)} KB).`,
      },
      metadata: { kind: "optimize.linearize", linearized: true, bytes: outBytes.byteLength },
    };
  },
});
