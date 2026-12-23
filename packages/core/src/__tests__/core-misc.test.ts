import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "../file-store";
import { LicenseManager, PRO_PRICING } from "../license";
import type { ToolManifest } from "@filedit/plugin-sdk";

const baseManifest: ToolManifest = {
  id: "pdf.merge",
  version: "0.1.0",
  status: "beta",
  tier: "free",
  category: "organize",
  name: { vi: "Ghép PDF", en: "Merge PDF" },
  description: { vi: "Ghép", en: "Merge" },
  keywords: ["ghep"],
  inputs: { accept: ["application/pdf"], min: 2, max: 50, maxFreeBatch: 5 },
  runtime: "client",
  capabilities: { offline: true, sendsDataOffDevice: false },
  parity: ["ilovepdf"],
};

describe("MemoryFileStore & LicenseManager", () => {
  it("stores, reads, lists, and deletes FileRefs without exposing raw buffers in ref", async () => {
    const store = new MemoryFileStore();
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const ref = await store.put("test.pdf", "application/pdf", bytes);
    expect(ref.size).toBe(5);
    expect(Object.keys(ref).sort()).toEqual(["createdAt", "id", "mime", "name", "size"]);

    const loaded = await store.getBytes(ref);
    expect(Array.from(loaded)).toEqual([1, 2, 3, 4, 5]);

    await store.delete(ref);
    expect(await store.list()).toHaveLength(0);
  });

  it("exposes 1M/3M/1Y pricing and enforces free batch limit upfront", () => {
    expect(PRO_PRICING.map((p) => p.cycle)).toEqual(["1m", "3m", "1y"]);

    const lm = new LicenseManager({ tier: "free" });
    expect(lm.canExecute(baseManifest, 5).allowed).toBe(true);
    expect(lm.canExecute(baseManifest, 6)).toEqual({
      allowed: false,
      reason: "batch_limit_exceeded",
      limit: 5,
    });
    expect(lm.canExecute({ ...baseManifest, tier: "pro" }, 1)).toEqual({
      allowed: false,
      reason: "pro_required",
    });

    lm.setState({ tier: "pro", cycle: "1y", expiresAt: Date.now() + 60_000 });
    expect(lm.canExecute({ ...baseManifest, tier: "pro" }, 50).allowed).toBe(true);
  });
});
