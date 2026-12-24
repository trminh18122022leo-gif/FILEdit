import {
  JobRunner,
  LicenseManager,
  MsStoreIapProvider,
  PluginRegistry,
  PresetStore,
  TaskHistoryStore,
  WebLicenseKeyProvider,
} from "@filedit/core";
import { convertToolDescriptors } from "@filedit/tools-convert/manifests";
import { optimizeToolDescriptors } from "@filedit/tools-optimize/manifests";
import { pdfToolDescriptors } from "@filedit/tools-pdf/manifests";
import { securityToolDescriptors } from "@filedit/tools-security/manifests";

/**
 * Single Source of Truth for the web & desktop app shell (Rule 1 — Plugin-Only).
 * Reads engine-free descriptors directly from each tool package's `./manifests` entry
 * so `pdf-lib`, `pdfjs-dist`, and `qpdf-wasm` remain strictly lazy-loaded inside the Web Worker (KPI K6).
 */
export const appRegistry = new PluginRegistry()
  .registerPackage(pdfToolDescriptors)
  .registerPackage(securityToolDescriptors)
  .registerPackage(optimizeToolDescriptors)
  .registerPackage(convertToolDescriptors);

export const jobRunner = new JobRunner();
export const webLicenseProvider = new WebLicenseKeyProvider();
export const msStoreProvider = new MsStoreIapProvider();
export const licenseManager = new LicenseManager({ tier: "free", source: "free" }, [
  msStoreProvider,
  webLicenseProvider,
]);
export const taskHistoryStore = new TaskHistoryStore();
export const presetStore = new PresetStore();
