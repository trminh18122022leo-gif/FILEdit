import QRCode from "qrcode";
import { PDFDocument, rgb } from "pdf-lib";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { qrCodeOptionsSchema, qrCodeToolDescriptor, type QrCodeOptions } from "./qr-code.meta";
import {
  checkAborted,
  decodeImageToRgba,
  embedAnyImageInPdf,
  embedVietnameseFonts,
  encodeRgbaToPng,
  hexToRgb01,
  hexToRgb255,
  PAPER_SIZES_PT,
} from "./shared";

export { qrCodeOptionsSchema, type QrCodeOptions } from "./qr-code.meta";

function escapeWifi(s: string): string {
  return s.replace(/([\\;,:"])/g, "\\$1");
}

function buildQrPayload(opts: QrCodeOptions): string {
  if (opts.mode === "wifi") {
    const auth = opts.wifiAuth;
    const pw = auth === "nopass" ? "" : `P:${escapeWifi(opts.wifiPassword)};`;
    return `WIFI:T:${auth};S:${escapeWifi(opts.wifiSsid)};${pw};`;
  }
  const value = opts.payload.trim();
  if (!value) throw new Error("Vui lòng nhập nội dung hoặc liên kết để tạo mã QR.");
  return value;
}

export const qrCodePlugin = defineTool<QrCodeOptions>({
  ...qrCodeToolDescriptor,
  async run(ctx, input, options) {
    checkAborted(ctx.signal);
    const opts = qrCodeOptionsSchema.parse(options);
    const qrContent = buildQrPayload(opts);
    const qr = QRCode.create(qrContent, { errorCorrectionLevel: opts.errorCorrection });
    const count = qr.modules.size;
    const data = qr.modules.data;

    let logoBytes: Uint8Array | null = null;
    let logoMime = "image/png";
    if (input[0]) {
      logoBytes = await ctx.files.getBytes(input[0]);
      const check = validateFileInput(logoBytes, ["image/png", "image/jpeg"], input[0].mime);
      if (!check.ok) throw new Error(`Ảnh logo không hợp lệ: ${check.error}`);
      logoMime = check.detectedMime;
    }

    if (opts.outputFormat === "png") {
      const quiet = 4;
      const modulePx = 12;
      const totalPx = (count + quiet * 2) * modulePx;
      const fg = hexToRgb255(opts.fgColor);
      const bg = hexToRgb255(opts.bgColor);
      const rgba = new Uint8ClampedArray(totalPx * totalPx * 4);
      for (let i = 0; i < totalPx * totalPx; i++) {
        rgba[i * 4] = bg.r;
        rgba[i * 4 + 1] = bg.g;
        rgba[i * 4 + 2] = bg.b;
        rgba[i * 4 + 3] = 255;
      }
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (!data[r * count + c]) continue;
          const x0 = (c + quiet) * modulePx;
          const y0 = (r + quiet) * modulePx;
          for (let dy = 0; dy < modulePx; dy++) {
            for (let dx = 0; dx < modulePx; dx++) {
              const off = ((y0 + dy) * totalPx + (x0 + dx)) * 4;
              rgba[off] = fg.r;
              rgba[off + 1] = fg.g;
              rgba[off + 2] = fg.b;
              rgba[off + 3] = 255;
            }
          }
        }
      }
      if (logoBytes) {
        const logo = await decodeImageToRgba(logoBytes, logoMime);
        const boxPx = Math.floor(totalPx * 0.22);
        const bx = Math.floor((totalPx - boxPx) / 2);
        const by = Math.floor((totalPx - boxPx) / 2);
        // Clear quiet box
        for (let y = by - 6; y < by + boxPx + 6; y++) {
          for (let x = bx - 6; x < bx + boxPx + 6; x++) {
            if (x < 0 || y < 0 || x >= totalPx || y >= totalPx) continue;
            const off = (y * totalPx + x) * 4;
            rgba[off] = bg.r;
            rgba[off + 1] = bg.g;
            rgba[off + 2] = bg.b;
            rgba[off + 3] = 255;
          }
        }
        // Nearest-neighbor blit of logo
        for (let y = 0; y < boxPx; y++) {
          for (let x = 0; x < boxPx; x++) {
            const sx = Math.floor((x / boxPx) * logo.width);
            const sy = Math.floor((y / boxPx) * logo.height);
            const soff = (sy * logo.width + sx) * 4;
            const alpha = (logo.data[soff + 3] ?? 255) / 255;
            if (alpha < 0.05) continue;
            const doff = ((by + y) * totalPx + (bx + x)) * 4;
            rgba[doff] = Math.round((logo.data[soff] ?? 0) * alpha + bg.r * (1 - alpha));
            rgba[doff + 1] = Math.round((logo.data[soff + 1] ?? 0) * alpha + bg.g * (1 - alpha));
            rgba[doff + 2] = Math.round((logo.data[soff + 2] ?? 0) * alpha + bg.b * (1 - alpha));
            rgba[doff + 3] = 255;
          }
        }
      }
      const pngBytes = encodeRgbaToPng(rgba, totalPx, totalPx);
      const outRef = await ctx.files.put(`filedit-qr-${opts.mode}.png`, "image/png", pngBytes);
      ctx.progress({ percent: 100 });
      return {
        outputs: [outRef],
        summary: {
          vi: `Đã tạo mã QR ${opts.mode.toUpperCase()} dạng PNG (${totalPx}×${totalPx}px).`,
          en: `Generated ${opts.mode.toUpperCase()} QR PNG (${totalPx}×${totalPx}px).`,
        },
        metadata: { mode: opts.mode, payload: qrContent, hasLogo: Boolean(logoBytes) },
      };
    }

    // Vector PDF output
    const pdfDoc = await PDFDocument.create();
    const { regular, bold } = await embedVietnameseFonts(pdfDoc);
    const a4 = PAPER_SIZES_PT.A4!;
    const page = pdfDoc.addPage([a4.width, a4.height]);
    const fg01 = hexToRgb01(opts.fgColor);
    const bg01 = hexToRgb01(opts.bgColor);
    const fgColor = rgb(fg01.r, fg01.g, fg01.b);
    const bgColor = rgb(bg01.r, bg01.g, bg01.b);

    const cardSize = 320;
    const quiet = 3;
    const cell = cardSize / (count + quiet * 2);
    const cardX = (a4.width - cardSize) / 2;
    const cardY = (a4.height - cardSize) / 2 + 24;

    page.drawRectangle({
      x: cardX - 18,
      y: cardY - 64,
      width: cardSize + 36,
      height: cardSize + 114,
      color: bgColor,
      borderColor: rgb(0.84, 0.82, 0.78),
      borderWidth: 1,
    });
    const heading =
      opts.mode === "wifi"
        ? `WiFi: ${opts.wifiSsid}`
        : opts.mode === "vietqr"
          ? "VietQR Thanh toán"
          : "Mã QR FILEdit";
    const headW = bold.widthOfTextAtSize(heading, 16);
    page.drawText(heading, { x: (a4.width - headW) / 2, y: cardY + cardSize + 18, size: 16, font: bold, color: fgColor });

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!data[r * count + c]) continue;
        page.drawRectangle({
          x: cardX + (c + quiet) * cell,
          y: cardY + cardSize - (r + quiet + 1) * cell,
          width: cell + 0.15,
          height: cell + 0.15,
          color: fgColor,
        });
      }
    }

    if (logoBytes) {
      const embedded = await embedAnyImageInPdf(pdfDoc, logoBytes, logoMime);
      const box = cardSize * 0.2;
      const bx = cardX + (cardSize - box) / 2;
      const by = cardY + (cardSize - box) / 2;
      page.drawRectangle({ x: bx - 5, y: by - 5, width: box + 10, height: box + 10, color: bgColor });
      page.drawImage(embedded, { x: bx, y: by, width: box, height: box });
    }

    if (opts.label.trim()) {
      const lw = regular.widthOfTextAtSize(opts.label, 12);
      page.drawText(opts.label, {
        x: (a4.width - lw) / 2,
        y: cardY - 36,
        size: 12,
        font: regular,
        color: rgb(0.34, 0.325, 0.306),
      });
    }

    const outBytes = await pdfDoc.save();
    const outRef = await ctx.files.put(`filedit-qr-${opts.mode}.pdf`, "application/pdf", outBytes);
    ctx.progress({ percent: 100 });
    return {
      outputs: [outRef],
      summary: {
        vi: `Đã tạo mã QR ${opts.mode.toUpperCase()} dạng PDF vector${logoBytes ? " có chèn logo" : ""}.`,
        en: `Generated vector QR PDF (${opts.mode.toUpperCase()})${logoBytes ? " with logo" : ""}.`,
      },
      metadata: { mode: opts.mode, payload: qrContent, hasLogo: Boolean(logoBytes) },
    };
  },
});
