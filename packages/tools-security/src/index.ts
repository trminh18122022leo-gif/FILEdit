import { passwordGenPlugin } from "./password-gen";
import { protectPdfPlugin } from "./protect";
import { redactSecurityPlugin } from "./redact";
import { sanitizeSecurityPlugin } from "./sanitize";
import { signDigitalPlugin } from "./sign-digital";
import { signSimplePlugin } from "./sign-simple";
import { signVerifyPlugin } from "./sign-verify";
import { smartRedactSecurityPlugin } from "./smart-redact";
import { unlockPdfPlugin } from "./unlock";

export {
  protectPdfPlugin,
  unlockPdfPlugin,
  passwordGenPlugin,
  signSimplePlugin,
  redactSecurityPlugin,
  smartRedactSecurityPlugin,
  sanitizeSecurityPlugin,
  signDigitalPlugin,
  signVerifyPlugin,
};

export const securityPlugins = [
  protectPdfPlugin,
  unlockPdfPlugin,
  passwordGenPlugin,
  signSimplePlugin,
  redactSecurityPlugin,
  smartRedactSecurityPlugin,
  sanitizeSecurityPlugin,
  signDigitalPlugin,
  signVerifyPlugin,
];
