import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { passwordGenToolDescriptor } from "./password-gen.meta";
import { protectToolDescriptor } from "./protect.meta";
import { redactToolDescriptor } from "./redact.meta";
import { sanitizeToolDescriptor } from "./sanitize.meta";
import { signDigitalToolDescriptor } from "./sign-digital.meta";
import { signSimpleToolDescriptor } from "./sign-simple.meta";
import { signVerifyToolDescriptor } from "./sign-verify.meta";
import { smartRedactToolDescriptor } from "./smart-redact.meta";
import { unlockToolDescriptor } from "./unlock.meta";

export const securityToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  protectToolDescriptor,
  unlockToolDescriptor,
  passwordGenToolDescriptor,
  signSimpleToolDescriptor,
  redactToolDescriptor,
  smartRedactToolDescriptor,
  sanitizeToolDescriptor,
  signDigitalToolDescriptor,
  signVerifyToolDescriptor,
] as ReadonlyArray<ToolDescriptor<unknown>>;
