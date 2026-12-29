import { bw1BitPdfPlugin } from "./bw-1bit";
import { compressPdfPlugin } from "./compress";
import { grayscalePdfPlugin } from "./grayscale";
import { invertPdfPlugin } from "./invert";
import { linearizePdfPlugin } from "./linearize";
import { pageColorPdfPlugin } from "./page-color";
import { repairPdfPlugin } from "./repair";
import { spaceAuditPdfPlugin } from "./space-audit";

export {
  grayscalePdfPlugin,
  bw1BitPdfPlugin,
  invertPdfPlugin,
  pageColorPdfPlugin,
  repairPdfPlugin,
  compressPdfPlugin,
  spaceAuditPdfPlugin,
  linearizePdfPlugin,
};

export const optimizePlugins = [
  grayscalePdfPlugin,
  bw1BitPdfPlugin,
  invertPdfPlugin,
  pageColorPdfPlugin,
  repairPdfPlugin,
  compressPdfPlugin,
  spaceAuditPdfPlugin,
  linearizePdfPlugin,
];
