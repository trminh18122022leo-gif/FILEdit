import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import {
  signSimpleOptionsSchema,
  signSimpleToolDescriptor,
  type SignSimpleOptions,
} from "./sign-simple.meta";

export { signSimpleOptionsSchema, type SignSimpleOptions } from "./sign-simple.meta";

function decodeDataUrlPng(dataUrl: string): Uint8Array | null {
  const m = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const binStr = atob(m[1]!);
  const out = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) out[i] = binStr.charCodeAt(i);
  return out;
}

async function loadNotoSansRegular(): Promise<Uint8Array> {
  const g = globalThis as unknown as { location?: { origin?: string } };
  if (g.location?.origin && /^https?:/.test(g.location.origin)) {
    const resp = await fetch(`${g.location.origin}/fonts/NotoSans-Regular.ttf`);
    if (!resp.ok) throw new Error(`Không nạp được font cục bộ NotoSans-Regular.ttf`);
    return new Uint8Array(await resp.arrayBuffer());
  }
  const fsSpec = "node:fs";
  const pathSpec = "node:path";
  const urlSpec = "node:url";
  const fsMod = (await import(/* @vite-ignore */ fsSpec)) as {
    readFileSync: (p: string) => Uint8Array;
  };
  const pathMod = (await import(/* @vite-ignore */ pathSpec)) as {
    dirname: (p: string) => string;
    resolve: (...p: string[]) => string;
  };
  const urlMod = (await import(/* @vite-ignore */ urlSpec)) as {
    fileURLToPath: (u: string) => string;
  };
  const thisDir = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
  const candidate = pathMod.resolve(thisDir, "../../../apps/web/public/fonts/NotoSans-Regular.ttf");
  return new Uint8Array(fsMod.readFileSync(candidate));
}

export const signSimplePlugin = defineTool<SignSimpleOptions>({
  ...signSimpleToolDescriptor,
  async run(ctx, input, options) {
    if (ctx.signal.aborted) throw new DOMException("Tác vụ đã bị hủy.", "AbortError");
    const pdfRef = input[0];
    if (!pdfRef) throw new Error("Vui lòng chọn 1 tệp PDF để ký.");
    const opts = signSimpleOptionsSchema.parse(options);
    const pdfBytes = await ctx.files.getBytes(pdfRef);
    const check = validateFileInput(pdfBytes, ["application/pdf"], pdfRef.mime);
    if (!check.ok) throw new Error(`Tệp PDF không hợp lệ: ${check.error}`);

    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: false });
    const pages = pdfDoc.getPages();
    const targetIdx =
      opts.pageNumber === 0
        ? pages.length - 1
        : Math.max(0, Math.min(pages.length - 1, opts.pageNumber - 1));
    const page = pages[targetIdx]!;
    const { width, height } = page.getSize();

    const sigW = (width * opts.widthPercent) / 100;
    const x = (width * opts.xPercent) / 100;
    const y = (height * opts.yPercent) / 100;

    let sigPngBytes: Uint8Array | null = null;
    if (input[1]) {
      const imgBytes = await ctx.files.getBytes(input[1]);
      const imgCheck = validateFileInput(imgBytes, ["image/png"], input[1].mime);
      if (!imgCheck.ok) throw new Error(`Ảnh chữ ký PNG không hợp lệ: ${imgCheck.error}`);
      sigPngBytes = imgBytes;
    } else if (opts.signatureDataUrl.trim()) {
      sigPngBytes = decodeDataUrlPng(opts.signatureDataUrl.trim());
    }

    pdfDoc.registerFontkit(fontkit);
    const fontBytes = await loadNotoSansRegular();
    const font = await pdfDoc.embedFont(fontBytes, { subset: true });

    let bottomY = y;
    if (sigPngBytes) {
      const embedded = await pdfDoc.embedPng(sigPngBytes);
      const sigH = (embedded.height / embedded.width) * sigW;
      page.drawImage(embedded, { x, y, width: sigW, height: sigH });
      bottomY = y - 10;
    } else {
      const name = opts.signerName.trim() || "Người ký";
      const sigH = 42;
      page.drawRectangle({
        x,
        y,
        width: sigW,
        height: sigH,
        borderColor: rgb(0.094, 0.188, 0.502),
        borderWidth: 0.9,
        color: rgb(0.97, 0.975, 0.99),
        opacity: 0.9,
      });
      page.drawText(name, {
        x: x + 10,
        y: y + 14,
        size: Math.min(18, Math.max(10, sigW / Math.max(5, name.length) * 1.45)),
        font,
        color: rgb(0.094, 0.188, 0.502),
      });
      bottomY = y - 12;
    }

    if (opts.includeDate) {
      const now = new Date();
      const dateStr = `Ngày ký: ${String(now.getDate()).padStart(2, "0")}/${String(
        now.getMonth() + 1
      ).padStart(2, "0")}/${now.getFullYear()}`;
      page.drawText(dateStr, {
        x,
        y: Math.max(8, bottomY),
        size: 8.5,
        font,
        color: rgb(0.34, 0.325, 0.306),
      });
    }

    const baseName = pdfRef.name.replace(/\.pdf$/i, "") || "document";
    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(`${baseName}-signed.pdf`, "application/pdf", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã chèn chữ ký lên trang ${targetIdx + 1}/${pages.length}.`,
        en: `Placed signature on page ${targetIdx + 1}/${pages.length}.`,
      },
      metadata: { pageNumber: targetIdx + 1, usedImage: Boolean(sigPngBytes) },
    };
  },
});
