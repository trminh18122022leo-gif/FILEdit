import { z } from "zod";
import type { ToolDescriptor } from "@filedit/plugin-sdk";

export const ACCEPTED_IMAGE_MIMES_META = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export const imgCompressOptionsSchema = z.object({
  format: z.enum(["jpeg", "png", "webp", "avif"]).default("webp").describe("Định dạng xuất"),
  quality: z.number().int().min(10).max(100).default(72).describe("Chất lượng (10–100)"),
});
export const imgCompressToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.compress",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Nén ảnh hàng loạt", en: "Compress Images" },
    description: {
      vi: "Nén JPG/PNG/WEBP/AVIF cục bộ (libvips LGPL-3.0) kèm thanh trượt so sánh trước/sau 60fps.",
      en: "Batch compress JPG/PNG/WEBP/AVIF locally (dynamic libvips LGPL-3.0) with 60fps before/after slider.",
    },
    keywords: ["nen anh", "compress image", "webp", "avif", "jpg", "png"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgCompressOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { format: "webp", quality: 72 },
};

export const imgResizeOptionsSchema = z.object({
  mode: z.enum(["px", "percent"]).default("px").describe("Đổi theo pixel hay phần trăm"),
  width: z.number().min(1).max(10000).default(800).describe("Chiều rộng (px hoặc %)"),
  height: z.number().min(0).max(10000).default(0).describe("Chiều cao (0 = giữ tỷ lệ)"),
  format: z.enum(["png", "jpeg", "webp"]).default("png").describe("Định dạng xuất"),
});
export const imgResizeToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.resize",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Đổi kích thước ảnh", en: "Resize Images" },
    description: { vi: "Đổi kích thước ảnh theo px hoặc %, tự giữ tỷ lệ khung hình.", en: "Resize images by pixels or percent while preserving aspect ratio." },
    keywords: ["resize image", "doi kich thuoc anh", "thu nho anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgResizeOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { mode: "px", width: 800, height: 0, format: "png" },
};

export const imgCropOptionsSchema = z.object({
  aspect: z.enum(["custom", "1:1", "4:3", "16:9", "3:4"]).default("1:1").describe("Tỷ lệ cắt"),
  x: z.number().min(0).default(0).describe("Tọa độ X (custom)"),
  y: z.number().min(0).default(0).describe("Tọa độ Y (custom)"),
  width: z.number().min(1).default(300).describe("Chiều rộng (custom)"),
  height: z.number().min(1).default(300).describe("Chiều cao (custom)"),
});
export const imgCropToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.crop",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Cắt ảnh", en: "Crop Image" },
    description: { vi: "Cắt ảnh theo tọa độ tùy chỉnh hoặc tỷ lệ chuẩn 1:1, 4:3, 16:9, 3:4.", en: "Crop images by custom coordinates or aspect presets." },
    keywords: ["crop image", "cat anh", "ti le"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 1 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgCropOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { aspect: "1:1", x: 0, y: 0, width: 300, height: 300 },
};

export const imgSmartRotateOptionsSchema = z.object({
  angle: z.enum(["90", "180", "270"]).default("90").describe("Góc xoay"),
  orientationFilter: z
    .enum(["all", "landscape-only", "portrait-only"])
    .default("landscape-only")
    .describe("Bộ lọc: Tất cả / Chỉ xoay ảnh ngang / Chỉ xoay ảnh dọc"),
});
export const imgSmartRotateToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.smart-rotate",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Xoay ảnh thông minh (ngang / dọc)", en: "Smart Rotate Images" },
    description: {
      vi: "Xoay ảnh hàng loạt với tùy chọn chỉ xoay ảnh ngang HOẶC chỉ xoay ảnh dọc.",
      en: "Rotate images selectively — all, landscape-only, or portrait-only.",
    },
    keywords: ["xoay anh", "smart rotate", "landscape only", "portrait only"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgSmartRotateOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { angle: "90", orientationFilter: "landscape-only" },
};

export const imgWatermarkOptionsSchema = z.object({
  text: z.string().default("© FILEdit").describe("Nội dung đóng dấu"),
  color: z.string().default("#D97757").describe("Màu chữ"),
  opacity: z.number().min(0.1).max(1).default(0.45).describe("Độ mờ"),
  angle: z.number().min(-90).max(90).default(-25).describe("Góc xoay"),
  fontSize: z.number().min(10).max(180).default(40).describe("Cỡ chữ"),
});
export const imgWatermarkToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.watermark",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Đóng dấu bản quyền ảnh", en: "Watermark Image" },
    description: { vi: "Chèn watermark chữ tiếng Việt có tùy chỉnh màu, góc xoay, độ mờ.", en: "Overlay customizable text watermark onto images." },
    keywords: ["watermark image", "dong dau anh", "ban quyen anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 30, maxFreeBatch: 5 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgWatermarkOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { text: "© FILEdit", color: "#D97757", opacity: 0.45, angle: -25, fontSize: 40 },
};

export const imgBlurPrivacyOptionsSchema = z.object({
  autoDetectFaces: z.boolean().default(true).describe("Tự phát hiện cụm khuôn mặt (màu da YCbCr)"),
  autoDetectPlates: z.boolean().default(true).describe("Tự phát hiện khung biển số xe tương phản cao"),
  blockSize: z.number().int().min(6).max(40).default(14).describe("Độ lớn ô làm mờ mosaic (px)"),
  manualRegionsJson: z.string().default("[]").describe("JSON vùng làm mờ thủ công [{x,y,width,height}]"),
});
export const imgBlurPrivacyToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.blur-privacy",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Làm mờ khuôn mặt & biển số xe", en: "Blur Faces & Privacy Regions" },
    description: {
      vi: "Tự phát hiện khuôn mặt / biển số xe hoặc vùng chọn tay, làm mờ mosaic phá hủy pixel vĩnh viễn cục bộ.",
      en: "Auto-detect faces/license plates or custom boxes and irreversibly pixelate them locally.",
    },
    keywords: ["blur face", "che mat", "bien so xe", "privacy blur", "mosaic"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 10 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf"],
  },
  options: imgBlurPrivacyOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { autoDetectFaces: true, autoDetectPlates: true, blockSize: 14, manualRegionsJson: "[]" },
};

export const imgMemeOptionsSchema = z.object({
  topText: z.string().default("KHI BẠN DÙNG FILEDIT").describe("Chữ phía trên"),
  bottomText: z.string().default("100% RIÊNG TƯ & OFFLINE").describe("Chữ phía dưới"),
  fontSize: z.number().min(16).max(160).default(44).describe("Cỡ chữ"),
});
export const imgMemeToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.meme",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Tạo ảnh Meme tiếng Việt", en: "Meme Generator" },
    description: { vi: "Chèn chú thích trên/dưới viền đen sắc nét hỗ trợ tiếng Việt.", en: "Add bold outlined top/bottom meme captions with Vietnamese support." },
    keywords: ["meme", "tao meme", "chu tren anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 1 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgMemeOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { topText: "KHI BẠN DÙNG FILEDIT", bottomText: "100% RIÊNG TƯ & OFFLINE", fontSize: 44 },
};

export const imgPhotoEditorOptionsSchema = z.object({
  filter: z.enum(["none", "grayscale", "sepia", "warm", "cool", "vintage"]).default("warm").describe("Bộ lọc màu"),
  brightness: z.number().min(0.4).max(2).default(1).describe("Độ sáng"),
  contrast: z.number().min(0.4).max(2).default(1).describe("Độ tương phản"),
  borderPx: z.number().int().min(0).max(60).default(0).describe("Độ dày khung viền (px)"),
  borderColor: z.string().default("#FAF9F6").describe("Màu khung viền"),
  caption: z.string().default("").describe("Chữ thêm lên ảnh"),
  sticker: z.enum(["none", "star", "heart", "check"]).default("none").describe("Sticker vector"),
});
export const imgPhotoEditorToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.photo-editor",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Chỉnh sửa ảnh (lọc màu / khung / sticker)", en: "Photo Editor" },
    description: { vi: "Chỉnh sáng, tương phản, bộ lọc màu, khung viền, chữ và sticker cục bộ.", en: "Adjust brightness, contrast, filters, borders, text, and stickers locally." },
    keywords: ["photo editor", "chinh anh", "bo loc mau", "sticker", "khung anh"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 1 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["ilovepdf"],
  },
  options: imgPhotoEditorOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { filter: "warm", brightness: 1, contrast: 1, borderPx: 0, borderColor: "#FAF9F6", caption: "", sticker: "none" },
};

export const imgJpg2GifOptionsSchema = z.object({
  fps: z.number().min(1).max(20).default(2).describe("Tốc độ khung hình (FPS)"),
  maxWidth: z.number().int().min(120).max(1280).default(480).describe("Chiều rộng tối đa (px)"),
  repeat: z.number().int().min(-1).max(100).default(0).describe("Số lần lặp (0 = vô hạn)"),
});
export const imgJpg2GifToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.jpg2gif",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "media",
    name: { vi: "Tạo ảnh GIF động từ nhiều ảnh", en: "Images to Animated GIF" },
    description: { vi: "Ghép 1–30 ảnh thành GIF89a động thật (`gifenc` MIT) tùy chỉnh tốc độ khung hình.", en: "Combine 1–30 images into an animated GIF89a with custom FPS." },
    keywords: ["jpg2gif", "gif", "tao anh dong", "animated gif"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 30, maxFreeBatch: 10 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 128 },
    parity: ["ilovepdf", "convertio"],
  },
  options: imgJpg2GifOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { fps: 2, maxWidth: 480, repeat: 0 },
};

export const imgAiCleanupOptionsSchema = z.object({
  mode: z.enum(["remove-bg", "upscale-2x", "upscale-4x"]).default("remove-bg").describe("Chế độ: Tách nền / Upscale 2x / 4x"),
  bgTolerance: z.number().min(8).max(90).default(32).describe("Ngưỡng tách nền (remove-bg)"),
});
export const imgAiCleanupToolDescriptor: ToolDescriptor<unknown> = {
  manifest: {
    id: "img.ai-cleanup",
    version: "0.6.0",
    status: "beta",
    tier: "pro",
    category: "media",
    name: { vi: "Tách nền & AI Upscale 2x/4x cục bộ", en: "Remove Background & AI Upscale" },
    description: {
      vi: "Tách nền trong suốt RGBA hoặc phóng to sắc nét 2x/4x cục bộ (sẵn móc ONNX WebGPU & fallback server Phase 3).",
      en: "Remove background to transparent PNG or upscale 2x/4x locally (ONNX WebGPU & Phase 3 server fallback hook ready).",
    },
    keywords: ["remove background", "tach nen", "upscale", "2x", "4x", "ai image"],
    inputs: { accept: ACCEPTED_IMAGE_MIMES_META, min: 1, max: 1 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, needsGpu: true, estimatedMemoryMB: 192 },
    parity: ["ilovepdf"],
  },
  options: imgAiCleanupOptionsSchema as unknown as ToolDescriptor<unknown>["options"],
  defaultOptions: { mode: "remove-bg", bgTolerance: 32 },
};
