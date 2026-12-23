import { protectPdfPlugin } from "./protect";

export {
  protectPdfPlugin,
  protectOptionsSchema,
  type ProtectOptions,
} from "./protect";

export const securityPlugins = [protectPdfPlugin];
