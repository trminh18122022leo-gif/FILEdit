import type { BillingCycle } from "@filedit/core";

export type PaddlePlanKey = BillingCycle;
export type PaddleEnvironment = "sandbox" | "production";

export interface BillingEnvInput {
  DEV?: boolean;
  VITE_ENABLE_INTERNAL_BILLING?: string;
  VITE_PADDLE_ENV?: string;
  VITE_PADDLE_CLIENT_TOKEN?: string;
  VITE_PADDLE_PRICE_1M?: string;
  VITE_PADDLE_PRICE_3M?: string;
  VITE_PADDLE_PRICE_1Y?: string;
}

export interface PaddleBillingConfig {
  enabled: boolean;
  configured: boolean;
  environment: PaddleEnvironment;
  clientToken: string;
  prices: Record<PaddlePlanKey, string>;
  missingVars: string[];
  duplicatePrices: string[];
}

export function resolveBillingConfig(env: BillingEnvInput): PaddleBillingConfig {
  const enabled = Boolean(env.DEV) || env.VITE_ENABLE_INTERNAL_BILLING === "true";
  const missingVars: string[] = [];
  const duplicatePrices: string[] = [];

  const rawEnv = env.VITE_PADDLE_ENV?.trim();
  let environment: PaddleEnvironment = "sandbox";
  if (rawEnv === "production" || rawEnv === "sandbox") {
    environment = rawEnv;
  } else {
    missingVars.push("VITE_PADDLE_ENV");
  }

  const clientToken = env.VITE_PADDLE_CLIENT_TOKEN?.trim() ?? "";
  if (!clientToken) {
    missingVars.push("VITE_PADDLE_CLIENT_TOKEN");
  }

  const price1m = env.VITE_PADDLE_PRICE_1M?.trim() ?? "";
  if (!price1m) {
    missingVars.push("VITE_PADDLE_PRICE_1M");
  }

  const price3m = env.VITE_PADDLE_PRICE_3M?.trim() ?? "";
  if (!price3m) {
    missingVars.push("VITE_PADDLE_PRICE_3M");
  }

  const price1y = env.VITE_PADDLE_PRICE_1Y?.trim() ?? "";
  if (!price1y) {
    missingVars.push("VITE_PADDLE_PRICE_1Y");
  }

  const priceEntries: ReadonlyArray<readonly [string, string]> = [
    ["VITE_PADDLE_PRICE_1M", price1m],
    ["VITE_PADDLE_PRICE_3M", price3m],
    ["VITE_PADDLE_PRICE_1Y", price1y],
  ];
  const seenById = new Map<string, string>();
  for (const [varName, priceId] of priceEntries) {
    if (!priceId) continue;
    const firstVar = seenById.get(priceId);
    if (firstVar) {
      duplicatePrices.push(`Duplicate Paddle price ID between ${firstVar} and ${varName}`);
    } else {
      seenById.set(priceId, varName);
    }
  }

  return {
    enabled,
    configured: enabled && missingVars.length === 0 && duplicatePrices.length === 0,
    environment,
    clientToken,
    prices: {
      "1m": price1m,
      "3m": price3m,
      "1y": price1y,
    },
    missingVars,
    duplicatePrices,
  };
}

/**
 * Rule 3 (MS Store Policy): Internal/Sandbox billing checkout is strictly gated.
 * Never throws at top-level when Paddle env vars are missing on public builds.
 */
export const isInternalBillingEnabled: boolean =
  Boolean(import.meta.env.DEV) || import.meta.env.VITE_ENABLE_INTERNAL_BILLING === "true";

export function getPaddleBillingConfig(): PaddleBillingConfig {
  return resolveBillingConfig(import.meta.env);
}
