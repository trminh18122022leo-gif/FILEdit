import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveBillingConfig, type PaddleBillingConfig } from "../config";
import {
  fetchLocalizedPrices,
  getPaddleClient,
  isPaddleScriptLoadError,
  openPaddleCheckout,
  resetPaddleClientForTesting,
  subscribePaddleEvents,
} from "../paddle";

const mockInitializePaddle = vi.fn();

vi.mock("@paddle/paddle-js", () => ({
  initializePaddle: (...args: unknown[]) => mockInitializePaddle(...args),
}));

const VALID_CONFIG: PaddleBillingConfig = {
  enabled: true,
  configured: true,
  environment: "sandbox",
  clientToken: "test_dummy_token_for_unit_tests",
  prices: {
    "1m": "pri_test_1m",
    "3m": "pri_test_3m",
    "1y": "pri_test_1y",
  },
  missingVars: [],
  duplicatePrices: [],
};

describe("Paddle Billing config & client", () => {
  beforeEach(() => {
    resetPaddleClientForTesting();
    mockInitializePaddle.mockReset();
  });

  it("gates internal billing strictly under Rule 3 and never throws when env vars are missing", () => {
    const publicDisabled = resolveBillingConfig({
      DEV: false,
      VITE_ENABLE_INTERNAL_BILLING: "false",
    });
    expect(publicDisabled.enabled).toBe(false);
    expect(publicDisabled.configured).toBe(false);
    expect(publicDisabled.missingVars).toContain("VITE_PADDLE_CLIENT_TOKEN");

    const devMissing = resolveBillingConfig({
      DEV: true,
      VITE_ENABLE_INTERNAL_BILLING: "false",
      VITE_PADDLE_ENV: "sandbox",
    });
    expect(devMissing.enabled).toBe(true);
    expect(devMissing.configured).toBe(false);

    const enabledComplete = resolveBillingConfig({
      DEV: false,
      VITE_ENABLE_INTERNAL_BILLING: "true",
      VITE_PADDLE_ENV: "sandbox",
      VITE_PADDLE_CLIENT_TOKEN: "test_tok",
      VITE_PADDLE_PRICE_1M: "pri_1",
      VITE_PADDLE_PRICE_3M: "pri_3",
      VITE_PADDLE_PRICE_1Y: "pri_12",
    });
    expect(enabledComplete.enabled).toBe(true);
    expect(enabledComplete.configured).toBe(true);
    expect(enabledComplete.missingVars).toEqual([]);
    expect(enabledComplete.duplicatePrices).toEqual([]);
  });

  it("rejects duplicate Paddle price IDs with a clear error message", async () => {
    const duplicateCfg = resolveBillingConfig({
      DEV: true,
      VITE_PADDLE_ENV: "sandbox",
      VITE_PADDLE_CLIENT_TOKEN: "test_tok",
      VITE_PADDLE_PRICE_1M: "pri_same",
      VITE_PADDLE_PRICE_3M: "pri_3",
      VITE_PADDLE_PRICE_1Y: "pri_same",
    });
    expect(duplicateCfg.configured).toBe(false);
    expect(duplicateCfg.duplicatePrices).toEqual([
      "Duplicate Paddle price ID between VITE_PADDLE_PRICE_1M and VITE_PADDLE_PRICE_1Y",
    ]);
    await expect(getPaddleClient(duplicateCfg)).rejects.toThrow(
      "Duplicate Paddle price ID between VITE_PADDLE_PRICE_1M and VITE_PADDLE_PRICE_1Y"
    );
  });

  it("detects Paddle script load errors requiring full page reload on retry", () => {
    expect(isPaddleScriptLoadError(new Error("Failed to load Paddle.js - v1"))).toBe(true);
    expect(isPaddleScriptLoadError(new Error("Paddle.js not available"))).toBe(true);
    expect(isPaddleScriptLoadError(new Error("Missing Paddle price preview for plan(s): 1m"))).toBe(
      false
    );
  });

  it("reuses singleton promise under concurrent StrictMode calls and resets on failure", async () => {
    const fakePaddle = { Checkout: { open: vi.fn() }, PricePreview: vi.fn() };

    mockInitializePaddle.mockRejectedValueOnce(new Error("network down"));
    await expect(getPaddleClient(VALID_CONFIG)).rejects.toThrow("network down");

    mockInitializePaddle.mockResolvedValueOnce(fakePaddle);
    const [p1, p2] = await Promise.all([
      getPaddleClient(VALID_CONFIG),
      getPaddleClient(VALID_CONFIG),
    ]);
    expect(p1).toBe(fakePaddle);
    expect(p2).toBe(fakePaddle);
    expect(mockInitializePaddle).toHaveBeenCalledTimes(2);
    expect(mockInitializePaddle).toHaveBeenLastCalledWith(
      expect.objectContaining({
        environment: "sandbox",
        token: VALID_CONFIG.clientToken,
      })
    );
  });

  it("forwards Paddle events to subscribers", async () => {
    let capturedCallback: ((evt: { name?: string }) => void) | undefined;
    mockInitializePaddle.mockImplementationOnce(async (opts: { eventCallback?: (evt: { name?: string }) => void }) => {
      capturedCallback = opts.eventCallback;
      return { Checkout: { open: vi.fn() }, PricePreview: vi.fn() };
    });

    const listener = vi.fn();
    const unsub = subscribePaddleEvents(listener);
    await getPaddleClient(VALID_CONFIG);
    capturedCallback?.({ name: "checkout.closed" });
    expect(listener).toHaveBeenCalledWith({ name: "checkout.closed" });
    unsub();
    capturedCallback?.({ name: "checkout.completed" });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("fetches PricePreview without countryCode and preserves formattedTotals.total verbatim", async () => {
    const pricePreview = vi.fn().mockResolvedValueOnce({
      data: {
        currencyCode: "VND",
        address: { countryCode: "VN", postalCode: null },
        details: {
          lineItems: [
            {
              price: { id: "pri_test_1m" },
              formattedTotals: { subtotal: "49.000 ₫", tax: "0 ₫", discount: "0 ₫", total: "49.000 ₫" },
            },
            {
              price: { id: "pri_test_3m" },
              formattedTotals: { subtotal: "129.000 ₫", tax: "0 ₫", discount: "0 ₫", total: "129.000 ₫" },
            },
            {
              price: { id: "pri_test_1y" },
              formattedTotals: { subtotal: "349.000 ₫", tax: "0 ₫", discount: "0 ₫", total: "349.000 ₫" },
            },
          ],
        },
      },
    });
    mockInitializePaddle.mockResolvedValueOnce({ PricePreview: pricePreview, Checkout: { open: vi.fn() } });

    const prices = await fetchLocalizedPrices(VALID_CONFIG);
    expect(pricePreview).toHaveBeenCalledTimes(1);
    const callArg = pricePreview.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(callArg).not.toHaveProperty("countryCode");
    expect(callArg).not.toHaveProperty("address");
    expect(callArg["items"]).toEqual([
      { priceId: "pri_test_1m", quantity: 1 },
      { priceId: "pri_test_3m", quantity: 1 },
      { priceId: "pri_test_1y", quantity: 1 },
    ]);
    expect(prices["1m"].formattedTotal).toBe("49.000 ₫");
    expect(prices["3m"].formattedTotal).toBe("129.000 ₫");
    expect(prices["1y"].formattedTotal).toBe("349.000 ₫");
    expect(prices["1y"].currencyCode).toBe("VND");
    expect(prices["1y"].countryCode).toBe("VN");
  });

  it("blocks checkout without userId and opens overlay checkout with exact params when signed in", async () => {
    const checkoutOpen = vi.fn();
    mockInitializePaddle.mockResolvedValue({ PricePreview: vi.fn(), Checkout: { open: checkoutOpen } });

    await expect(
      openPaddleCheckout({
        planKey: "1y",
        currentUser: { id: "   ", email: "a@b.com" },
        theme: "dark",
        configOverride: VALID_CONFIG,
      })
    ).rejects.toThrow("signed in");
    expect(checkoutOpen).not.toHaveBeenCalled();

    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { location: { origin: "https://app.filedit.test" } },
    });
    try {
      await openPaddleCheckout({
        planKey: "1y",
        currentUser: { id: "usr_123", email: "user@filedit.test" },
        theme: "dark",
        configOverride: VALID_CONFIG,
      });
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWindow });
    }

    expect(checkoutOpen).toHaveBeenCalledWith({
      items: [{ priceId: "pri_test_1y", quantity: 1 }],
      customer: { email: "user@filedit.test" },
      customData: { userId: "usr_123", plan: "1y" },
      settings: {
        displayMode: "overlay",
        variant: "one-page",
        theme: "dark",
        successUrl: "https://app.filedit.test/welcome?checkout=success",
      },
    });
  });
});
