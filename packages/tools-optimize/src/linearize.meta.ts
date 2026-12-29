import { z } from "zod";
import { defineToolDescriptor } from "@filedit/plugin-sdk";

export const linearizeOptionsSchema = z.object({});
export type LinearizeOptions = z.infer<typeof linearizeOptionsSchema>;

export const linearizeToolDescriptor = defineToolDescriptor<LinearizeOptions>({
  manifest: {
    id: "optimize.linearize",
    version: "0.6.0",
    status: "beta",
    tier: "free",
    category: "optimize",
    name: { vi: "Tối ưu xem nhanh trên Web (Linearize)", en: "Linearize PDF (Fast Web View)" },
    description: {
      vi: "Tuyến tính hóa tệp PDF bằng qpdf-wasm giúp tải và xem trang đầu tức thì trên trình duyệt.",
      en: "Linearizes PDFs via qpdf-wasm for Fast Web View streaming.",
    },
    keywords: ["linearize", "fast web view", "xem nhanh web", "qpdf"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1, maxBytesClient: 100 * 1024 * 1024 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false, estimatedMemoryMB: 96 },
    parity: ["acrobat", "pdf24"],
  },
  options: linearizeOptionsSchema,
  defaultOptions: {},
});
