import type { Tier, ToolManifest } from "@filedit/plugin-sdk";

export type BillingCycle = "1m" | "3m" | "1y";

export interface PricingPlan {
  cycle: BillingCycle;
  usd: number;
  vnd: number;
  savingsPercent: number;
}

export const PRO_PRICING: ReadonlyArray<PricingPlan> = [
  { cycle: "1m", usd: 4.99, vnd: 49_000, savingsPercent: 0 },
  { cycle: "3m", usd: 12.99, vnd: 129_000, savingsPercent: 13 },
  { cycle: "1y", usd: 35.99, vnd: 349_000, savingsPercent: 40 },
];

export interface LicenseState {
  tier: Tier;
  cycle?: BillingCycle;
  expiresAt?: number;
}

export interface AccessDecision {
  allowed: boolean;
  reason?: "pro_required" | "batch_limit_exceeded";
  limit?: number;
}

/**
 * Transparent Free vs Pro LicenseManager (Rule 10 — Zero Dark Pattern).
 * Always checks entitlement BEFORE opening/running a tool, never locks Save after editing.
 */
export class LicenseManager {
  private state: LicenseState;

  constructor(initialState: LicenseState = { tier: "free" }) {
    this.state = initialState;
  }

  getState(): LicenseState {
    if (
      this.state.tier === "pro" &&
      this.state.expiresAt !== undefined &&
      this.state.expiresAt <= Date.now()
    ) {
      return { tier: "free" };
    }
    return { ...this.state };
  }

  isPro(): boolean {
    return this.getState().tier === "pro";
  }

  setState(next: LicenseState): void {
    this.state = { ...next };
  }

  canExecute(manifest: ToolManifest, fileCount: number): AccessDecision {
    if (this.isPro()) {
      return { allowed: true };
    }

    if (manifest.tier === "pro") {
      return { allowed: false, reason: "pro_required" };
    }

    const freeBatch = manifest.inputs.maxFreeBatch;
    if (freeBatch !== undefined && fileCount > freeBatch) {
      return { allowed: false, reason: "batch_limit_exceeded", limit: freeBatch };
    }

    return { allowed: true };
  }
}
