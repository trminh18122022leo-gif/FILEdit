import { bw1BitPdfPlugin } from "./bw-1bit";
import { grayscalePdfPlugin } from "./grayscale";
import { invertPdfPlugin } from "./invert";
import { pageColorPdfPlugin } from "./page-color";
import { repairPdfPlugin } from "./repair";

export { grayscalePdfPlugin, grayscaleOptionsSchema, type GrayscaleOptions } from "./grayscale";
export { bw1BitPdfPlugin, bw1BitOptionsSchema, type Bw1BitOptions } from "./bw-1bit";
export { invertPdfPlugin, invertOptionsSchema, type InvertOptions } from "./invert";
export { pageColorPdfPlugin, pageColorOptionsSchema, type PageColorOptions } from "./page-color";
export { repairPdfPlugin, repairOptionsSchema, type RepairOptions } from "./repair";

export const optimizePlugins = [
  grayscalePdfPlugin,
  bw1BitPdfPlugin,
  invertPdfPlugin,
  pageColorPdfPlugin,
  repairPdfPlugin,
];
