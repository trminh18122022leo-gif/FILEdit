import type { ToolDescriptor } from "@filedit/plugin-sdk";
import {
  imgAiCleanupToolDescriptor,
  imgBlurPrivacyToolDescriptor,
  imgCompressToolDescriptor,
  imgCropToolDescriptor,
  imgJpg2GifToolDescriptor,
  imgMemeToolDescriptor,
  imgPhotoEditorToolDescriptor,
  imgResizeToolDescriptor,
  imgSmartRotateToolDescriptor,
  imgWatermarkToolDescriptor,
} from "./img-meta";

/** Engine-free descriptor list for homepage UI & PluginRegistry lazy loading (KPI K6). */
export const mediaToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  imgCompressToolDescriptor,
  imgResizeToolDescriptor,
  imgCropToolDescriptor,
  imgSmartRotateToolDescriptor,
  imgWatermarkToolDescriptor,
  imgBlurPrivacyToolDescriptor,
  imgMemeToolDescriptor,
  imgPhotoEditorToolDescriptor,
  imgJpg2GifToolDescriptor,
  imgAiCleanupToolDescriptor,
];
