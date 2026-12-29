import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { ocrScanToolsToolDescriptor } from "./ocr-scan-tools.meta";
import { ocrSearchableToolDescriptor } from "./ocr-searchable.meta";

export const ocrToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  ocrSearchableToolDescriptor,
  ocrScanToolsToolDescriptor,
] as ReadonlyArray<ToolDescriptor<unknown>>;
