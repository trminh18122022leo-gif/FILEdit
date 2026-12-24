import { describe, expect, it } from "vitest";
import { verifyPhase1FixtureChecksums } from "../fixtures";

describe("Phase 1 synthetic fixture integrity", () => {
  it("verifies all Phase 1 fixtures SHA-256 checksums and count >= 50", () => {
    const res = verifyPhase1FixtureChecksums();
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    expect(res.count).toBeGreaterThanOrEqual(50);
  });
});
