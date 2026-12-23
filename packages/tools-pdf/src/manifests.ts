import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { mergeToolDescriptor } from "./merge.meta";
import { rotateToolDescriptor } from "./rotate.meta";

export { mergeToolDescriptor, mergeOptionsSchema, type MergeOptions } from "./merge.meta";
export { rotateToolDescriptor, rotateOptionsSchema, type RotateOptions } from "./rotate.meta";

/** Engine-free descriptor list for homepage UI & PluginRegistry lazy loading. */
export const pdfToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  mergeToolDescriptor as ToolDescriptor<unknown>,
  rotateToolDescriptor as ToolDescriptor<unknown>,
];
