import { imgAiCleanupPlugin } from "./img-ai-cleanup";
import { imgBlurPrivacyPlugin } from "./img-blur-privacy";
import { imgCompressPlugin } from "./img-compress";
import { imgCropPlugin } from "./img-crop";
import { imgJpg2GifPlugin } from "./img-jpg2gif";
import { imgMemePlugin } from "./img-meme";
import { imgPhotoEditorPlugin } from "./img-photo-editor";
import { imgResizePlugin } from "./img-resize";
import { imgSmartRotatePlugin } from "./img-smart-rotate";
import { imgWatermarkPlugin } from "./img-watermark";

export {
  imgCompressPlugin,
  imgResizePlugin,
  imgCropPlugin,
  imgSmartRotatePlugin,
  imgWatermarkPlugin,
  imgBlurPrivacyPlugin,
  imgMemePlugin,
  imgPhotoEditorPlugin,
  imgJpg2GifPlugin,
  imgAiCleanupPlugin,
};

export const mediaPlugins = [
  imgCompressPlugin,
  imgResizePlugin,
  imgCropPlugin,
  imgSmartRotatePlugin,
  imgWatermarkPlugin,
  imgBlurPrivacyPlugin,
  imgMemePlugin,
  imgPhotoEditorPlugin,
  imgJpg2GifPlugin,
  imgAiCleanupPlugin,
];
