import type { Tier, ToolManifest } from "@filedit/plugin-sdk";

export type BillingCycle = "1m" | "3m" | "1y";

export interface PricingPlan {
  cycle: BillingCycle;
  usd: number;
  vnd: number;
  savingsPercent: number;
  storeSku: string;
  recommended?: boolean;
}

export const PRO_PRICING: ReadonlyArray<PricingPlan> = [
  { cycle: "1m", usd: 4.99, vnd: 49_000, savingsPercent: 0, storeSku: "filedit_pro_1m" },
  { cycle: "3m", usd: 12.99, vnd: 129_000, savingsPercent: 13, storeSku: "filedit_pro_3m" },
  {
    cycle: "1y",
    usd: 35.99,
    vnd: 349_000,
    savingsPercent: 40,
    storeSku: "filedit_pro_1y",
    recommended: true,
  },
];

export interface LicenseState {
  tier: Tier;
  cycle?: BillingCycle;
  expiresAt?: number;
  source?: "free" | "ms-store" | "web-key";
  licenseId?: string;
}

export interface AccessDecision {
  allowed: boolean;
  reason?: "pro_required" | "batch_limit_exceeded" | "pro_preset_required";
  limit?: number;
}

export interface LicenseProvider {
  readonly id: "ms-store" | "web-key";
  getStatus(): Promise<LicenseState>;
  refresh(): Promise<LicenseState>;
}

/**
 * Placeholder public ECDSA P-256 JWK for offline Web license token verification (`FD1.<payload>.<sig>`).
 * Replace with the live production MoR signing key before public launch (never embeds private key!).
 */
export const DEFAULT_LICENSE_PUBLIC_JWK: JsonWebKey = {
  kty: "EC",
  crv: "P-256",
  x: "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU",
  y: "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0",
  ext: true,
};

function base64UrlToBytes(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64u.length / 4) * 4, "=");
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export interface SignedLicensePayload {
  id: string;
  tier: "pro";
  cycle: BillingCycle;
  exp: number; // unix ms
}

/**
 * Verifies an offline ECDSA P-256 (SHA-256) license key token formatted as `FD1.<payloadB64u>.<sigB64u>`.
 */
export async function verifyOfflineLicenseToken(
  token: string,
  publicJwk: JsonWebKey = DEFAULT_LICENSE_PUBLIC_JWK
): Promise<{ valid: true; payload: SignedLicensePayload } | { valid: false; error: string }> {
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts[0] !== "FD1") {
    return { valid: false, error: "Định dạng mã kích hoạt không hợp lệ (phải bắt đầu bằng FD1.)." };
  }

  try {
    const payloadB64 = parts[1]!;
    const sigB64 = parts[2]!;
    const sigBytes = base64UrlToBytes(sigB64);
    const dataBytes = new TextEncoder().encode(`${parts[0]}.${payloadB64}`);

    const key = await globalThis.crypto.subtle.importKey(
      "jwk",
      publicJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
    const ok = await globalThis.crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
      dataBytes.buffer.slice(dataBytes.byteOffset, dataBytes.byteOffset + dataBytes.byteLength) as ArrayBuffer
    );
    if (!ok) {
      return { valid: false, error: "Chữ ký số mã kích hoạt không hợp lệ hoặc đã bị chỉnh sửa." };
    }

    const decoded = new TextDecoder("utf-8").decode(base64UrlToBytes(payloadB64));
    const payload = JSON.parse(decoded) as Partial<SignedLicensePayload>;
    if (
      payload.tier !== "pro" ||
      typeof payload.exp !== "number" ||
      typeof payload.id !== "string" ||
      (payload.cycle !== "1m" && payload.cycle !== "3m" && payload.cycle !== "1y")
    ) {
      return { valid: false, error: "Nội dung mã kích hoạt thiếu trường bắt buộc." };
    }
    if (payload.exp <= Date.now()) {
      return { valid: false, error: "Mã kích hoạt Pro đã hết hạn." };
    }

    return { valid: true, payload: payload as SignedLicensePayload };
  } catch {
    return { valid: false, error: "Không thể giải mã hoặc xác thực mã kích hoạt offline." };
  }
}

/**
 * Microsoft Store IAP Provider (bridges to Tauri Store command when packaged as MSIX).
 * Fails gracefully to `free` outside Microsoft Store — ZERO fake purchase buttons (Rule 3).
 */
export class MsStoreIapProvider implements LicenseProvider {
  readonly id = "ms-store" as const;

  async getStatus(): Promise<LicenseState> {
    if (
      typeof window === "undefined" ||
      !("__TAURI_INTERNALS__" in (window as unknown as Record<string, unknown>))
    ) {
      return { tier: "free", source: "free" };
    }
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const res = await invoke<{ active?: boolean; sku?: string; expiresAt?: number }>(
        "get_store_license_status"
      );
      if (res?.active) {
        const plan = PRO_PRICING.find((p) => p.storeSku === res.sku);
        return {
          tier: "pro",
          cycle: plan?.cycle ?? "1y",
          expiresAt: res.expiresAt,
          source: "ms-store",
        };
      }
    } catch {
      // Command unavailable in dev/unlicensed builds
    }
    return { tier: "free", source: "free" };
  }

  async refresh(): Promise<LicenseState> {
    return this.getStatus();
  }
}

/**
 * Offline Web License Key Provider (Lemon Squeezy / Paddle MoR signed ECDSA P-256 tokens).
 */
export class WebLicenseKeyProvider implements LicenseProvider {
  readonly id = "web-key" as const;
  private readonly storageKey: string;
  private readonly publicJwk: JsonWebKey;

  constructor(options?: { storageKey?: string; publicJwk?: JsonWebKey }) {
    this.storageKey = options?.storageKey ?? "filedit.licenseKey.v1";
    this.publicJwk = options?.publicJwk ?? DEFAULT_LICENSE_PUBLIC_JWK;
  }

  async activate(token: string): Promise<{ ok: true; state: LicenseState } | { ok: false; error: string }> {
    const res = await verifyOfflineLicenseToken(token, this.publicJwk);
    if (!res.valid) return { ok: false, error: res.error };

    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(this.storageKey, token.trim());
      }
    } catch {
      // ignore storage errors
    }
    return {
      ok: true,
      state: {
        tier: "pro",
        cycle: res.payload.cycle,
        expiresAt: res.payload.exp,
        source: "web-key",
        licenseId: res.payload.id,
      },
    };
  }

  clear(): void {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(this.storageKey);
      }
    } catch {
      // ignore
    }
  }

  async getStatus(): Promise<LicenseState> {
    try {
      if (typeof localStorage === "undefined") return { tier: "free", source: "free" };
      const token = localStorage.getItem(this.storageKey);
      if (!token) return { tier: "free", source: "free" };
      const res = await verifyOfflineLicenseToken(token, this.publicJwk);
      if (!res.valid) return { tier: "free", source: "free" };
      return {
        tier: "pro",
        cycle: res.payload.cycle,
        expiresAt: res.payload.exp,
        source: "web-key",
        licenseId: res.payload.id,
      };
    } catch {
      return { tier: "free", source: "free" };
    }
  }

  async refresh(): Promise<LicenseState> {
    return this.getStatus();
  }
}

/**
 * Transparent Free vs Pro LicenseManager (Rule 10 — Zero Dark Pattern).
 * Always checks entitlement BEFORE opening/running a tool or saving Pro presets.
 * NEVER locks Save/Download after a user processes files in Free mode.
 */
export class LicenseManager {
  private state: LicenseState;
  private readonly providers: ReadonlyArray<LicenseProvider>;

  constructor(
    initialState: LicenseState = { tier: "free", source: "free" },
    providers: ReadonlyArray<LicenseProvider> = []
  ) {
    this.state = initialState;
    this.providers = providers;
  }

  getState(): LicenseState {
    if (
      this.state.tier === "pro" &&
      this.state.expiresAt !== undefined &&
      this.state.expiresAt <= Date.now()
    ) {
      return { tier: "free", source: "free" };
    }
    return { ...this.state };
  }

  isPro(): boolean {
    return this.getState().tier === "pro";
  }

  setState(next: LicenseState): void {
    this.state = { ...next };
  }

  async syncProviders(): Promise<LicenseState> {
    for (const provider of this.providers) {
      const status = await provider.getStatus();
      if (status.tier === "pro") {
        this.setState(status);
        return this.getState();
      }
    }
    this.setState({ tier: "free", source: "free" });
    return this.getState();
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

  canUseAdvancedPresets(): AccessDecision {
    if (this.isPro()) return { allowed: true };
    return { allowed: false, reason: "pro_preset_required" };
  }
}
