import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { bw1BitToolDescriptor } from "./bw-1bit.meta";
import { grayscaleToolDescriptor } from "./grayscale.meta";
import { invertToolDescriptor } from "./invert.meta";
import { pageColorToolDescriptor } from "./page-color.meta";
import { repairToolDescriptor } from "./repair.meta";

export { grayscaleToolDescriptor, grayscaleOptionsSchema, type GrayscaleOptions } from "./grayscale.meta";
export { bw1BitToolDescriptor, bw1BitOptionsSchema, type Bw1BitOptions } from "./bw-1bit.meta";
export { invertToolDescriptor, invertOptionsSchema, type InvertOptions } from "./invert.meta";
export { pageColorToolDescriptor, pageColorOptionsSchema, type PageColorOptions } from "./page-color.meta";
export { repairToolDescriptor, repairOptionsSchema, type RepairOptions } from "./repair.meta";

export const optimizeToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  grayscaleToolDescriptor as ToolDescriptor<unknown>,
  bw1BitToolDescriptor as ToolDescriptor<unknown>,
  invertToolDescriptor as ToolDescriptor<unknown>,
  pageColorToolDescriptor as ToolDescriptor<unknown>,
  repairToolDescriptor as ToolDescriptor<unknown>,
];
