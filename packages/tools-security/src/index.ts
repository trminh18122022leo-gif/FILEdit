import { passwordGenPlugin } from "./password-gen";
import { protectPdfPlugin } from "./protect";
import { signSimplePlugin } from "./sign-simple";
import { unlockPdfPlugin } from "./unlock";

export { protectPdfPlugin, protectOptionsSchema, type ProtectOptions } from "./protect";
export { unlockPdfPlugin, unlockOptionsSchema, type UnlockOptions } from "./unlock";
export {
  passwordGenPlugin,
  passwordGenOptionsSchema,
  type PasswordGenOptions,
} from "./password-gen";
export { signSimplePlugin, signSimpleOptionsSchema, type SignSimpleOptions } from "./sign-simple";

export const securityPlugins = [
  protectPdfPlugin,
  unlockPdfPlugin,
  passwordGenPlugin,
  signSimplePlugin,
];
