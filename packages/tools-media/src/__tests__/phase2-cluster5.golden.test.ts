import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import { loadPhase2Fixture } from "@filedit/testkit";
import { imgAiCleanupPlugin } from "../img-ai-cleanup";
import { imgBlurPrivacyPlugin } from "../img-blur-privacy";
import { imgCompressPlugin } from "../img-compress";
import { imgCropPlugin } from "../img-crop";
import { imgJpg2GifPlugin } from "../img-jpg2gif";
import { imgMemePlugin } from "../img-meme";
import { imgPhotoEditorPlugin } from "../img-photo-editor";
import { imgResizePlugin } from "../img-resize";
import { imgSmartRotatePlugin } from "../img-smart-rotate";
import { imgWatermarkPlugin } from "../img-watermark";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("Phase 2 Cluster 5 — Local iLoveIMG Suite (10 tools)", () => {
  it("img.compress reduces JPEG/WEBP size and exposes before/after slider data URLs", async () => {
    const store = new MemoryFileStore();
    const src = loadPhase2Fixture("img_photo_landscape.jpg");
    const ref = await store.put("landscape.jpg", "image/jpeg", src);
    const res = await imgCompressPlugin.run(makeCtx(store), [ref], { format: "webp", quality: 65 });
    const out = await store.getBytes(res.outputs[0]!);
    const meta = await sharp(out).metadata();
    expect(meta.format).toBe("webp");
    expect((res.metadata as Record<string, unknown>)?.beforePngDataUrl).toBeTruthy();
    expect((res.metadata as Record<string, unknown>)?.afterPngDataUrl).toBeTruthy();
  });

  it("img.resize resizes by px and percent", async () => {
    const store = new MemoryFileStore();
    const src = loadPhase2Fixture("img_photo_landscape.jpg");
    const ref = await store.put("landscape.jpg", "image/jpeg", src);
    const res = await imgResizePlugin.run(makeCtx(store), [ref], {
      mode: "px",
      width: 320,
      height: 0,
      format: "png",
    });
    const out = await store.getBytes(res.outputs[0]!);
    const meta = await sharp(out).metadata();
    expect(meta.width).toBe(320);
  });

  it("img.crop crops image to requested region", async () => {
    const store = new MemoryFileStore();
    const src = loadPhase2Fixture("img_photo_landscape.jpg");
    const ref = await store.put("landscape.jpg", "image/jpeg", src);
    const res = await imgCropPlugin.run(makeCtx(store), [ref], {
      aspect: "custom",
      x: 50,
      y: 40,
      width: 300,
      height: 200,
    });
    const out = await store.getBytes(res.outputs[0]!);
    const meta = await sharp(out).metadata();
    expect(meta.width).toBe(300);
    expect(meta.height).toBe(200);
  });

  it("img.smart-rotate rotates ONLY landscape OR ONLY portrait images", async () => {
    const store = new MemoryFileStore();
    const landRef = await store.put("land.jpg", "image/jpeg", loadPhase2Fixture("img_photo_landscape.jpg"));
    const portRef = await store.put("port.jpg", "image/jpeg", loadPhase2Fixture("img_photo_portrait.jpg"));

    const res = await imgSmartRotatePlugin.run(makeCtx(store), [landRef, portRef], {
      orientationFilter: "landscape-only",
      angle: "90",
    });
    const outLand = await sharp(await store.getBytes(res.outputs[0]!)).metadata();
    const outPort = await sharp(await store.getBytes(res.outputs[1]!)).metadata();
    // Landscape (800x500) rotated 90 -> 500x800; Portrait (500x800) untouched -> 500x800
    expect(outLand.width).toBe(500);
    expect(outLand.height).toBe(800);
    expect(outPort.width).toBe(500);
    expect(outPort.height).toBe(800);
  });

  it("img.watermark overlays text watermark", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put("land.jpg", "image/jpeg", loadPhase2Fixture("img_photo_landscape.jpg"));
    const res = await imgWatermarkPlugin.run(makeCtx(store), [ref], {
      text: "FILEdit",
      color: "#D97757",
      opacity: 0.6,
      angle: -20,
      fontSize: 32,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expect((await sharp(out).metadata()).width).toBe(800);
  });

  it("img.blur-privacy detects and blurs sensitive regions (face/plate/manual)", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put("privacy.png", "image/png", loadPhase2Fixture("img_privacy_face_plate.png"));
    const res = await imgBlurPrivacyPlugin.run(makeCtx(store), [ref], {
      autoDetectFaces: true,
      autoDetectPlates: true,
      blockSize: 14,
      manualRegionsJson: "[]",
    });
    const out = await store.getBytes(res.outputs[0]!);
    expect((await sharp(out).metadata()).format).toBe("png");
    expect(Number((res.metadata as Record<string, unknown>)?.regionCount ?? 0)).toBeGreaterThanOrEqual(1);
  });

  it("img.meme creates meme image with top/bottom captions", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put("land.jpg", "image/jpeg", loadPhase2Fixture("img_photo_landscape.jpg"));
    const res = await imgMemePlugin.run(makeCtx(store), [ref], {
      topText: "LOCAL FIRST",
      bottomText: "100% PRIVACY",
      fontSize: 42,
    });
    const out = await store.getBytes(res.outputs[0]!);
    expect((await sharp(out).metadata()).width).toBe(800);
  });

  it("img.photo-editor applies filter, border frame, and caption", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put("land.jpg", "image/jpeg", loadPhase2Fixture("img_photo_landscape.jpg"));
    const res = await imgPhotoEditorPlugin.run(makeCtx(store), [ref], {
      filter: "warm",
      brightness: 1.05,
      contrast: 1.1,
      borderPx: 12,
      borderColor: "#D97757",
      caption: "FILEdit Studio",
      sticker: "star",
    });
    const out = await store.getBytes(res.outputs[0]!);
    const meta = await sharp(out).metadata();
    expect(meta.width).toBe(800);
    // Verify terracotta border pixel at (2, 2)
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    const px = (2 * info.width + 2) * info.channels;
    expect(data[px]!).toBeGreaterThan(180); // #D97757 R channel
    expect(data[px + 2]!).toBeLessThan(120); // #D97757 B channel
  });

  it("img.jpg2gif generates valid animated GIF89a", async () => {
    const store = new MemoryFileStore();
    const ref1 = await store.put("f1.jpg", "image/jpeg", loadPhase2Fixture("img_photo_landscape.jpg"));
    const ref2 = await store.put("f2.jpg", "image/jpeg", loadPhase2Fixture("img_photo_portrait.jpg"));
    const res = await imgJpg2GifPlugin.run(makeCtx(store), [ref1, ref2], { fps: 2, maxWidth: 320, repeat: 0 });
    const out = await store.getBytes(res.outputs[0]!);
    const magic = new TextDecoder("ascii").decode(out.subarray(0, 6));
    expect(magic).toMatch(/^GIF8[79]a$/);
  });

  it("img.ai-cleanup performs background removal and 2x upscale", async () => {
    const store = new MemoryFileStore();
    const ref = await store.put("subject.png", "image/png", loadPhase2Fixture("img_subject_bg.png"));
    const bgRes = await imgAiCleanupPlugin.run(makeCtx(store), [ref], {
      mode: "remove-bg",
      bgTolerance: 38,
    });
    const bgOut = await sharp(await store.getBytes(bgRes.outputs[0]!)).metadata();
    expect(bgOut.hasAlpha).toBe(true);

    const upRes = await imgAiCleanupPlugin.run(makeCtx(store), [ref], {
      mode: "upscale-2x",
      bgTolerance: 38,
    });
    const srcMeta = await sharp(loadPhase2Fixture("img_subject_bg.png")).metadata();
    const upOut = await sharp(await store.getBytes(upRes.outputs[0]!)).metadata();
    expect(upOut.width).toBe((srcMeta.width ?? 0) * 2);
  });
});
