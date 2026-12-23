import { describe, expect, it, vi } from "vitest";
import { defineTool, defineToolDescriptor, type AnyZodSchema } from "@filedit/plugin-sdk";
import { PluginRegistry } from "../registry";

const stubSchema = {} as AnyZodSchema;

const mergeDesc = defineToolDescriptor({
  manifest: {
    id: "pdf.merge",
    version: "0.1.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Ghép PDF", en: "Merge PDF" },
    description: { vi: "Ghép nhiều PDF", en: "Merge PDFs" },
    keywords: ["ghep pdf", "merge"],
    inputs: { accept: ["application/pdf"], min: 2, max: 50, maxFreeBatch: 5 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false },
    parity: ["ilovepdf"],
  },
  options: stubSchema,
  defaultOptions: {},
});

const rotateDesc = defineToolDescriptor({
  manifest: {
    id: "pdf.rotate",
    version: "0.1.0",
    status: "beta",
    tier: "free",
    category: "organize",
    name: { vi: "Xoay trang PDF", en: "Rotate PDF" },
    description: { vi: "Xoay trang PDF", en: "Rotate PDF pages" },
    keywords: ["xoay pdf", "rotate"],
    inputs: { accept: ["application/pdf"], min: 1, max: 1 },
    runtime: "client",
    capabilities: { offline: true, sendsDataOffDevice: false },
    parity: ["pdf24"],
  },
  options: stubSchema,
  defaultOptions: { angle: "90" as const },
});

describe("PluginRegistry dynamic package loading & dispatch", () => {
  it("registers engine-free descriptors and lazy-loads a package exactly once", async () => {
    const loadPackage = vi.fn(async () => [
      defineTool({
        ...mergeDesc,
        run: async () => ({ outputs: [] }),
      }),
      defineTool({
        ...rotateDesc,
        run: async () => ({ outputs: [] }),
      }),
    ]);

    const registry = new PluginRegistry().registerPackage([mergeDesc, rotateDesc], loadPackage);
    expect(registry.getManifests().map((m) => m.id)).toEqual(["pdf.merge", "pdf.rotate"]);
    expect(registry.search("ghep pdf").map((d) => d.manifest.id)).toEqual(["pdf.merge"]);
    expect(registry.matchMime("application/pdf")).toHaveLength(2);
    expect(loadPackage).not.toHaveBeenCalled();

    const p1 = await registry.resolve("pdf.merge");
    const p2 = await registry.resolve("pdf.rotate");
    expect(p1.manifest.id).toBe("pdf.merge");
    expect(p2.manifest.id).toBe("pdf.rotate");
    expect(loadPackage).toHaveBeenCalledTimes(1);
  });

  it("rejects duplicate tool IDs and unknown resolve calls", async () => {
    const registry = new PluginRegistry().registerPackage([mergeDesc]);
    expect(() => registry.registerPackage([mergeDesc])).toThrow(/Duplicate tool id/);
    await expect(registry.resolve("unknown.tool")).rejects.toThrow(/unknown\.tool/);
  });
});
