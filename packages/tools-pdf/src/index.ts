import { mergePdfPlugin } from "./merge";
import { rotatePdfPlugin } from "./rotate";

export { mergePdfPlugin, mergeOptionsSchema, type MergeOptions } from "./merge";
export { rotatePdfPlugin, rotateOptionsSchema, type RotateOptions } from "./rotate";

export const pdfPlugins = [mergePdfPlugin, rotatePdfPlugin];
