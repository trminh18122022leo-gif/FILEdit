import { JobRunner, LicenseManager, PluginRegistry } from "@filedit/core";
import { pdfToolDescriptors } from "@filedit/tools-pdf/manifests";
import { securityToolDescriptors } from "@filedit/tools-security/manifests";

/**
 * Single Source of Truth for the web app shell (Rule 1 — Plugin-Only).
 * Reads engine-free descriptors directly from each tool package's `./manifests` entry
 * so `pdf-lib` and `qpdf-wasm` remain strictly lazy-loaded inside the Web Worker (KPI K6).
 */
export const appRegistry = new PluginRegistry()
  .registerPackage(pdfToolDescriptors)
  .registerPackage(securityToolDescriptors);

export const jobRunner = new JobRunner();

export const licenseManager = new LicenseManager({ tier: "free" });
