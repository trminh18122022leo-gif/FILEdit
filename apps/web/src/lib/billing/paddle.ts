import type { BillingCycle } from "@filedit/core";
import type { Paddle, PaddleEventData } from "@paddle/paddle-js";
import { getPaddleBillingConfig, type PaddleBillingConfig } from "./config";

export interface LocalizedPlanPrice {
  planKey: BillingCycle;
  priceId: string;
  formattedTotal: string;
  formattedSubtotal: string;
  formattedTax: string;
  currencyCode: string;
  countryCode: string | null;
}

export interface OpenPaddleCheckoutParams {
  planKey: BillingCycle;
  currentUser: { id: string; email?: string | null };
  theme: "light" | "dark";
  configOverride?: PaddleBillingConfig;
}

let paddlePromise: Promise<Paddle> | null = null;
const eventListeners = new Set<(event: PaddleEventData) => void>();

export function subscribePaddleEvents(listener: (event: PaddleEventData) => void): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

export function resetPaddleClientForTesting(): void {
  paddlePromise = null;
  eventListeners.clear();
}

/**
 * Detects script-load rejections from `@paddle/paddle-js`.
 * Because the SDK caches its rejected `promiseMap["v1"]` indefinitely,
 * callers should trigger a full page reload to retry script loading.
 */
export function isPaddleScriptLoadError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /Failed to load Paddle\.js|Paddle\.js not available/i.test(message);
}

/**
 * StrictMode-safe Paddle.js singleton loader.
 * Uses dynamic import so `@paddle/paddle-js` is kept out of the initial homepage bundle (KPI K6)
 * and never loaded when `isInternalBillingEnabled` is false (Rule 3).
 * Resets cached promise on failure so subsequent retries can succeed.
 */
export function getPaddleClient(configOverride?: PaddleBillingConfig): Promise<Paddle> {
  const config = configOverride ?? getPaddleBillingConfig();

  if (!config.enabled) {
    return Promise.reject(new Error("Internal billing is disabled in this build."));
  }

  if (!config.configured) {
    const reasons: string[] = [];
    if (config.missingVars.length > 0) {
      reasons.push(`missing ${config.missingVars.join(", ")}`);
    }
    if (config.duplicatePrices.length > 0) {
      reasons.push(config.duplicatePrices.join("; "));
    }
    return Promise.reject(
      new Error(`Paddle billing configuration is invalid: ${reasons.join(" | ")}`)
    );
  }

  if (paddlePromise) {
    return paddlePromise;
  }

  paddlePromise = (async () => {
    try {
      const { initializePaddle } = await import("@paddle/paddle-js");
      const instance = await initializePaddle({
        environment: config.environment,
        token: config.clientToken,
        eventCallback: (event) => {
          for (const listener of eventListeners) {
            listener(event);
          }
        },
      });

      if (!instance) {
        throw new Error("Paddle SDK failed to initialize.");
      }

      return instance;
    } catch (err) {
      paddlePromise = null;
      throw err;
    }
  })();

  return paddlePromise;
}

/**
 * Fetches localized PPP prices for all 3 plans directly from Paddle PricePreview.
 * Intentionally omits `countryCode` and `address` so Paddle detects the buyer's country from IP.
 * Returns `formattedTotals.total` verbatim without currency conversion or `Intl.NumberFormat`.
 */
export async function fetchLocalizedPrices(
  configOverride?: PaddleBillingConfig
): Promise<Record<BillingCycle, LocalizedPlanPrice>> {
  const config = configOverride ?? getPaddleBillingConfig();
  const paddle = await getPaddleClient(config);

  const planByPriceId = new Map<string, BillingCycle>([
    [config.prices["1m"], "1m"],
    [config.prices["3m"], "3m"],
    [config.prices["1y"], "1y"],
  ]);

  const response = await paddle.PricePreview({
    items: [
      { priceId: config.prices["1m"], quantity: 1 },
      { priceId: config.prices["3m"], quantity: 1 },
      { priceId: config.prices["1y"], quantity: 1 },
    ],
  });

  const countryCode = response.data.address?.countryCode ?? null;
  const currencyCode = response.data.currencyCode;
  const result: Partial<Record<BillingCycle, LocalizedPlanPrice>> = {};

  for (const item of response.data.details.lineItems) {
    const planKey = planByPriceId.get(item.price.id);
    if (!planKey) continue;
    result[planKey] = {
      planKey,
      priceId: item.price.id,
      formattedTotal: item.formattedTotals.total,
      formattedSubtotal: item.formattedTotals.subtotal,
      formattedTax: item.formattedTotals.tax,
      currencyCode,
      countryCode,
    };
  }

  const missingPlans: BillingCycle[] = [];
  for (const key of ["1m", "3m", "1y"] as const) {
    if (!result[key]) missingPlans.push(key);
  }
  if (missingPlans.length > 0) {
    throw new Error(`Missing Paddle price preview for plan(s): ${missingPlans.join(", ")}`);
  }

  return result as Record<BillingCycle, LocalizedPlanPrice>;
}

/**
 * Opens Paddle Checkout Overlay synced with FILEdit's theme and authenticated user ID.
 */
export async function openPaddleCheckout({
  planKey,
  currentUser,
  theme,
  configOverride,
}: OpenPaddleCheckoutParams): Promise<void> {
  const userId = currentUser?.id?.trim();
  if (!userId) {
    throw new Error("User must be signed in before opening Paddle Checkout.");
  }

  const config = configOverride ?? getPaddleBillingConfig();
  const paddle = await getPaddleClient(config);
  const selectedPriceId = config.prices[planKey];
  const userEmail = currentUser.email?.trim() || undefined;

  paddle.Checkout.open({
    items: [{ priceId: selectedPriceId, quantity: 1 }],
    ...(userEmail ? { customer: { email: userEmail } } : {}),
    customData: { userId, plan: planKey },
    settings: {
      displayMode: "overlay",
      variant: "one-page",
      theme,
      successUrl: `${window.location.origin}/welcome?checkout=success`,
    },
  });
}
