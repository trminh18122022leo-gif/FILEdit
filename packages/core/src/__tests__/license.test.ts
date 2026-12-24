import { describe, expect, it } from "vitest";
import { LicenseManager, PRO_PRICING, verifyOfflineLicenseToken } from "../license";

function bytesToBase64Url(bytes: Uint8Array): string {
  const b64 = Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signToken(
  privKey: CryptoKey,
  payload: Record<string, unknown>
): Promise<string> {
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const data = new TextEncoder().encode(`FD1.${payloadB64}`);
  const sig = new Uint8Array(
    await globalThis.crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privKey, data)
  );
  return `FD1.${payloadB64}.${bytesToBase64Url(sig)}`;
}

describe("Free / Pro LicenseManager & offline ECDSA P-256 token verification", () => {
  it("exposes exact 3 billing cycles matching PLAN.md", () => {
    expect(PRO_PRICING.map((p) => [p.cycle, p.usd, p.vnd])).toEqual([
      ["1m", 4.99, 49_000],
      ["3m", 12.99, 129_000],
      ["1y", 35.99, 349_000],
    ]);
    expect(PRO_PRICING[2]?.recommended).toBe(true);
  });

  it("verifies valid signed token, rejects expired, malformed, and 1-byte tampered tokens", async () => {
    const pair = await globalThis.crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"]
    );
    const pubJwk = await globalThis.crypto.subtle.exportKey("jwk", pair.publicKey);

    const validTok = await signToken(pair.privateKey, {
      id: "lic_test_001",
      tier: "pro",
      cycle: "1y",
      exp: Date.now() + 86_400_000,
    });
    const okRes = await verifyOfflineLicenseToken(validTok, pubJwk);
    expect(okRes.valid).toBe(true);

    // Tamper 1 char in payload
    const parts = validTok.split(".");
    const tamperedPayload =
      parts[1]!.slice(0, -1) + (parts[1]!.endsWith("A") ? "B" : "A");
    const tamperedRes = await verifyOfflineLicenseToken(
      `FD1.${tamperedPayload}.${parts[2]}`,
      pubJwk
    );
    expect(tamperedRes.valid).toBe(false);

    // Expired token
    const expiredTok = await signToken(pair.privateKey, {
      id: "lic_exp",
      tier: "pro",
      cycle: "1m",
      exp: Date.now() - 10_000,
    });
    const expRes = await verifyOfflineLicenseToken(expiredTok, pubJwk);
    expect(expRes.valid).toBe(false);

    // Malformed
    expect((await verifyOfflineLicenseToken("INVALID_KEY", pubJwk)).valid).toBe(false);
  });

  it("gates advanced presets upfront for Free users without blocking Free tool outputs", () => {
    const mgr = new LicenseManager({ tier: "free" });
    expect(mgr.canUseAdvancedPresets().allowed).toBe(false);
    expect(mgr.canUseAdvancedPresets().reason).toBe("pro_preset_required");

    mgr.setState({ tier: "pro", cycle: "1y", expiresAt: Date.now() + 60_000 });
    expect(mgr.canUseAdvancedPresets().allowed).toBe(true);
  });
});
