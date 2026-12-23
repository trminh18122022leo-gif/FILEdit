import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const mergeOptionsSchema = z.object({});
export type MergeOptions = z.infer<typeof mergeOptionsSchema>;

export const mergeToolDescriptor = defineToolDescriptor<MergeOptions>({
  manifest: {
    id: "pdf.merge",
    version: "0.1.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Ghép PDF", en: "Merge PDF" },
    description: {
      vi: "Ghép nhiều tệp PDF theo đúng thứ tự kéo-thả ngay trên máy, giữ nguyên dấu tiếng Việt.",
      en: "Combine multiple PDF files in drag-and-drop order locally while preserving fonts.",
    },
    keywords: ["ghep pdf", "noi file", "merge", "combine pdf", "sap xep"],
    inputs: {
      accept: ["application/pdf"],
      min: 2,
      max: 50,
      maxFreeBatch: 5,
      maxBytesClient: 100 * 1024 * 1024,
    },
    runtime: "client",
    capabilities: {
      offline: true,
      sendsDataOffDevice: false,
      estimatedMemoryMB: 64,
    },
    parity: ["ilovepdf", "pdf24", "acrobat", "pdfx", "readdle"],
  },
  options: mergeOptionsSchema,
  defaultOptions: {},
});
