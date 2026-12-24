import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { runQpdf } from "./shared/qpdf";
import { unlockOptionsSchema, unlockToolDescriptor, type UnlockOptions } from "./unlock.meta";

export { unlockOptionsSchema, type UnlockOptions } from "./unlock.meta";

export const unlockPdfPlugin = defineTool<UnlockOptions>({
  ...unlockToolDescriptor,
  async run(ctx, input, options) {
    if (ctx.signal.aborted) throw new DOMException("Tác vụ đã bị hủy.", "AbortError");
    const ref = input[0];
    if (!ref) throw new Error("Vui lòng chọn 1 tệp PDF cần mở khóa.");
    const opts = unlockOptionsSchema.parse(options);
    const bytes = await ctx.files.getBytes(ref);
    const check = validateFileInput(bytes, ["application/pdf"], ref.mime);
    if (!check.ok) throw new Error(`Tệp đầu vào không hợp lệ: ${check.error}`);

    ctx.progress({ percent: 35, message: "Đang giải mã PDF bằng qpdf-wasm..." });
    const res = await runQpdf(bytes, (inPath, outPath) => [
      `--password=${opts.password}`,
      "--decrypt",
      "--",
      inPath,
      outPath,
    ]);

    if ((res.exitCode !== 0 && res.exitCode !== 3) || !res.output || res.output.byteLength === 0) {
      if (/password/i.test(res.stderr) || res.exitCode === 2) {
        throw new Error(
          "Mật khẩu không đúng hoặc tệp PDF bị hỏng. Vui lòng kiểm tra lại mật khẩu và thử lại."
        );
      }
      throw new Error(`Không thể mở khóa tệp PDF (mã qpdf ${res.exitCode}).`);
    }

    const baseName = ref.name.replace(/\.pdf$/i, "") || "document";
    const outRef = await ctx.files.put(`${baseName}-unlocked.pdf`, "application/pdf", res.output);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: "Đã gỡ mật khẩu và mở khóa tệp PDF thành công.",
        en: "Successfully decrypted and unlocked the PDF file.",
      },
      metadata: { decrypted: true },
    };
  },
});
