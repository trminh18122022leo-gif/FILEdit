import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { bw1BitToolDescriptor } from "./bw-1bit.meta";
import { compressToolDescriptor } from "./compress.meta";
import { grayscaleToolDescriptor } from "./grayscale.meta";
import { invertToolDescriptor } from "./invert.meta";
import { linearizeToolDescriptor } from "./linearize.meta";
import { pageColorToolDescriptor } from "./page-color.meta";
import { repairToolDescriptor } from "./repair.meta";
import { spaceAuditToolDescriptor } from "./space-audit.meta";

export const optimizeToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  grayscaleToolDescriptor as ToolDescriptor<unknown>,
  bw1BitToolDescriptor as ToolDescriptor<unknown>,
  invertToolDescriptor as ToolDescriptor<unknown>,
  pageColorToolDescriptor as ToolDescriptor<unknown>,
  repairToolDescriptor as ToolDescriptor<unknown>,
  compressToolDescriptor as ToolDescriptor<unknown>,
  spaceAuditToolDescriptor as ToolDescriptor<unknown>,
  linearizeToolDescriptor as ToolDescriptor<unknown>,
];
