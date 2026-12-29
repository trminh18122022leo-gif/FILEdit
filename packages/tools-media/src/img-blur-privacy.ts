import { z } from "zod";
import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, sanitizeBaseName, type RgbaImage } from "@filedit/tools-pdf/shared";
import { ACCEPTED_IMAGE_MIMES, decodeImageUniversal, encodeImageUniversal } from "./shared/image-engine";

export const imgBlurPrivacyOptionsSchema = z.object({
  autoDetectFaces: z.boolean().default(true).describe("Tự phát hiện cụm khuôn mặt (màu da YCbCr)"),
  autoDetectPlates: z.boolean().default(true).describe("Tự phát hiện khung biển số xe tương phản cao"),
  blockSize: z.number().int().min(6).max(40).default(14).describe("Độ lớn ô làm mờ mosaic (px)"),
  manualRegionsJson: z.string().default("[]").describe("JSON vùng làm mờ thủ công [{x,y,width,height}]"),
});
export type ImgBlurPrivacyOptions = z.infer<typeof imgBlurPrivacyOptionsSchema>;

export const imgBlurPrivacyToolDescriptor = {
  manifest: {
    id: "img.blur-privacy",
    version: "0.6.0",
    status: "beta" as const,
    tier: "free" as const,
    category: "media" as const,
    name: { vi: "Làm mờ khuôn mặt & biển số xe", en: "Blur Faces & Privacy Regions" },
    description: {
      vi: "Tự phát hiện khuôn mặt / biển số xe hoặc vùng chọn tay, làm mờ mosaic phá hủy pixel vĩnh viễn cục bộ.",
      en: "Auto-detect faces/license plates or custom boxes and irreversibly pixelate them locally.",
    },
    keywords: ["blur face", "che mat", "bien so xe", "privacy blur", "mosaic"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES, min: 1, max: 10 },
    runtime: "client" as const,
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgBlurPrivacyOptionsSchema,
  defaultOptions: { autoDetectFaces: true, autoDetectPlates: true, blockSize: 14, manualRegionsJson: "[]" },
};

interface Box { x: number; y: number; width: number; height: number; kind: string }

function detectPrivacyRegions(img: RgbaImage, detectFaces: boolean, detectPlates: boolean): Box[] {
  const regions: Box[] = [];
  const step = 4;
  const gw = Math.ceil(img.width / step);
  const gh = Math.ceil(img.height / step);

  if (detectFaces) {
    const mask = new Uint8Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const off = (Math.min(img.height - 1, gy * step) * img.width + Math.min(img.width - 1, gx * step)) * 4;
        const r = img.data[off] ?? 0;
        const g = img.data[off + 1] ?? 0;
        const b = img.data[off + 2] ?? 0;
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (r > 120 && r > g && g > b && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
          mask[gy * gw + gx] = 1;
        }
      }
    }
    const visited = new Uint8Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const idx = gy * gw + gx;
        if (!mask[idx] || visited[idx]) continue;
        const stack = [idx];
        visited[idx] = 1;
        let minX = gx, maxX = gx, minY = gy, maxY = gy, count = 0;
        while (stack.length > 0) {
          const cur = stack.pop()!;
          const cx = cur % gw;
          const cy = Math.floor(cur / gw);
          count++;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx!;
            const ny = cy + dy!;
            if (nx >= 0 && ny >= 0 && nx < gw && ny < gh) {
              const ni = ny * gw + nx;
              if (mask[ni] && !visited[ni]) {
                visited[ni] = 1;
                stack.push(ni);
              }
            }
          }
        }
        const bw = (maxX - minX + 1) * step;
        const bh = (maxY - minY + 1) * step;
        if (count >= 40 && bw >= 36 && bh >= 36 && bw / bh >= 0.45 && bw / bh <= 2.2) {
          regions.push({ x: minX * step, y: minY * step, width: bw, height: bh, kind: "face" });
        }
      }
    }
  }

  if (detectPlates) {
    // Detect horizontal rectangular dark-bordered white plate boxes (aspect 2.2–5.5)
    for (let y = 10; y < img.height - 20; y += 6) {
      let edgeRun = 0;
      let startX = -1;
      for (let x = 0; x < img.width; x += 2) {
        const off = (y * img.width + x) * 4;
        const lum = 0.299 * (img.data[off] ?? 255) + 0.587 * (img.data[off + 1] ?? 255) + 0.114 * (img.data[off + 2] ?? 255);
        if (lum < 80) {
          if (startX === -1) startX = x;
          edgeRun += 2;
        } else {
          if (edgeRun >= 110 && edgeRun <= img.width * 0.7) {
            const ph = Math.round(edgeRun * 0.28);
            const yBot = Math.min(img.height - 1, y + ph);
            let botDark = 0;
            let checks = 0;
            for (let bx = startX; bx < startX + edgeRun; bx += 8) {
              checks++;
              const bo = (yBot * img.width + bx) * 4;
              const bl = 0.299 * (img.data[bo] ?? 255) + 0.587 * (img.data[bo + 1] ?? 255) + 0.114 * (img.data[bo + 2] ?? 255);
              if (bl < 110) botDark++;
            }
            if (checks > 0 && botDark / checks >= 0.45) {
              const dup = regions.some((r) => r.kind === "plate" && Math.abs(r.x - startX) < 30 && Math.abs(r.y - y) < 30);
              if (!dup) {
                regions.push({ x: startX, y, width: edgeRun, height: ph, kind: "plate" });
              }
            }
          }
          edgeRun = 0;
          startX = -1;
        }
      }
    }
  }

  return regions;
}

function applyMosaic(img: RgbaImage, box: Box, blockSize: number): void {
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(img.width, Math.ceil(box.x + box.width));
  const y1 = Math.min(img.height, Math.ceil(box.y + box.height));
  for (let by = y0; by < y1; by += blockSize) {
    for (let bx = x0; bx < x1; bx += blockSize) {
      let rSum = 0, gSum = 0, bSum = 0, cnt = 0;
      const ex = Math.min(x1, bx + blockSize);
      const ey = Math.min(y1, by + blockSize);
      for (let y = by; y < ey; y++) {
        for (let x = bx; x < ex; x++) {
          const o = (y * img.width + x) * 4;
          rSum += img.data[o] ?? 0;
          gSum += img.data[o + 1] ?? 0;
          bSum += img.data[o + 2] ?? 0;
          cnt++;
        }
      }
      const r = Math.round(rSum / Math.max(1, cnt));
      const g = Math.round(gSum / Math.max(1, cnt));
      const b = Math.round(bSum / Math.max(1, cnt));
      for (let y = by; y < ey; y++) {
        for (let x = bx; x < ex; x++) {
          const o = (y * img.width + x) * 4;
          img.data[o] = r;
          img.data[o + 1] = g;
          img.data[o + 2] = b;
        }
      }
    }
  }
}

export const imgBlurPrivacyPlugin = defineTool<ImgBlurPrivacyOptions>({
  ...imgBlurPrivacyToolDescriptor,
  async run(ctx, input, rawOptions) {
    const opts = imgBlurPrivacyOptionsSchema.parse(rawOptions);
    const manual = z
      .array(z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() }))
      .parse(JSON.parse(opts.manualRegionsJson.trim() || "[]"))
      .map((m) => ({ ...m, kind: "manual" }));

    const outputs = [];
    const allRegions: Box[] = [];
    for (const f of input) {
      checkAborted(ctx.signal);
      const bytes = await ctx.files.getBytes(f);
      const check = validateFileInput(bytes, ACCEPTED_IMAGE_MIMES, f.mime);
      if (!check.ok) throw new Error(check.error ?? "Ảnh không hợp lệ.");
      const rgba = await decodeImageUniversal(bytes, check.detectedMime);
      const auto = detectPrivacyRegions(rgba, opts.autoDetectFaces, opts.autoDetectPlates);
      const targets = [...auto, ...manual];
      for (const box of targets) {
        applyMosaic(rgba, box, opts.blockSize);
        allRegions.push(box);
      }
      const enc = await encodeImageUniversal(rgba, "png", 92);
      outputs.push(await ctx.files.put(`blurred_${sanitizeBaseName(f.name)}.png`, enc.mime, enc.bytes));
    }

    return {
      outputs,
      summary: {
        vi: `Đã làm mờ vĩnh viễn ${allRegions.length} vùng riêng tư trên ${outputs.length} ảnh.`,
        en: `Permanently blurred ${allRegions.length} privacy region(s) across ${outputs.length} image(s).`,
      },
      metadata: { kind: "img.blur-privacy", regionCount: allRegions.length, regions: allRegions },
    };
  },
});
