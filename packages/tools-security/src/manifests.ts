import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { passwordGenToolDescriptor } from "./password-gen.meta";
import { protectToolDescriptor } from "./protect.meta";
import { signSimpleToolDescriptor } from "./sign-simple.meta";
import { unlockToolDescriptor } from "./unlock.meta";

export { protectToolDescriptor, protectOptionsSchema, type ProtectOptions } from "./protect.meta";
export { unlockToolDescriptor, unlockOptionsSchema, type UnlockOptions } from "./unlock.meta";
export {
  passwordGenToolDescriptor,
  passwordGenOptionsSchema,
  type PasswordGenOptions,
} from "./password-gen.meta";
export {
  signSimpleToolDescriptor,
  signSimpleOptionsSchema,
  type SignSimpleOptions,
} from "./sign-simple.meta";

export const securityToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  protectToolDescriptor,
  unlockToolDescriptor,
  passwordGenToolDescriptor,
  signSimpleToolDescriptor,
] as ReadonlyArray<ToolDescriptor<unknown>>;
