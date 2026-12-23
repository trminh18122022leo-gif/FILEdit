import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  assertValidManifest,
  describeZodOptions,
  validateToolManifest,
  type ToolManifest,
} from "../index";

const validManifest: ToolManifest = {
  id: "pdf.merge",
  version: "0.1.0",
  status: "beta",
  tier: "free",
  category: "organize",
  name: { vi: "Ghép PDF", en: "Merge PDF" },
  description: {
    vi: "Ghép nhiều tệp PDF thành một tệp duy nhất ngay trên máy.",
    en: "Combine multiple PDF files into one locally.",
  },
  keywords: ["ghep pdf", "merge", "noi file pdf"],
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
  parity: ["ilovepdf", "pdf24", "acrobat"],
};

describe("plugin-sdk manifest validation", () => {
  it("accepts a valid ToolManifest", () => {
    const res = validateToolManifest(validManifest);
    expect(res.ok).toBe(true);
    expect(() => assertValidManifest(validManifest)).not.toThrow();
  });

  it("rejects invalid tool id format", () => {
    const res = validateToolManifest({ ...validManifest, id: "Invalid_ID" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.startsWith("id:"))).toBe(true);
    }
  });

  it("rejects invalid semver version", () => {
    const res = validateToolManifest({ ...validManifest, version: "1.0" });
    expect(res.ok).toBe(false);
  });

  it("rejects missing English or Vietnamese name", () => {
    const res = validateToolManifest({
      ...validManifest,
      name: { vi: "Ghép", en: "" },
    });
    expect(res.ok).toBe(false);
  });

  it("rejects inputs.max < inputs.min", () => {
    const res = validateToolManifest({
      ...validManifest,
      inputs: { ...validManifest.inputs, min: 5, max: 2 },
    });
    expect(res.ok).toBe(false);
  });

  it("rejects client runtime claiming sendsDataOffDevice: true", () => {
    const res = validateToolManifest({
      ...validManifest,
      runtime: "client",
      capabilities: { offline: true, sendsDataOffDevice: true },
    });
    expect(res.ok).toBe(false);
  });

  it("rejects unknown tier value", () => {
    const res = validateToolManifest({
      ...validManifest,
      tier: "enterprise",
    });
    expect(res.ok).toBe(false);
  });

  it("generates option field descriptors from Zod schema", () => {
    const schema = z.object({
      userPassword: z.string().min(1).describe("Mật khẩu mở tệp"),
      angle: z.enum(["90", "180", "270"]).default("90"),
      allowPrint: z.boolean().default(true),
      copies: z.number().min(1).max(10).default(1),
    });
    const fields = describeZodOptions(schema);
    expect(fields.find((f) => f.key === "userPassword")?.kind).toBe("password");
    expect(fields.find((f) => f.key === "angle")?.kind).toBe("select");
    expect(fields.find((f) => f.key === "allowPrint")?.kind).toBe("boolean");
    expect(fields.find((f) => f.key === "copies")?.min).toBe(1);
    expect(fields.find((f) => f.key === "copies")?.max).toBe(10);
  });
});
