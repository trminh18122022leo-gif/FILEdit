import type { ToolDescriptor } from "@filedit/plugin-sdk";
import { protectToolDescriptor } from "./protect.meta";

export { protectToolDescriptor, protectOptionsSchema, type ProtectOptions } from "./protect.meta";

/** Engine-free descriptor list for homepage UI & PluginRegistry lazy loading. */
export const securityToolDescriptors: ReadonlyArray<ToolDescriptor<unknown>> = [
  protectToolDescriptor as ToolDescriptor<unknown>,
];
