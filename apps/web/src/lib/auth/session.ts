import { licenseManager } from "../../registry";
import { isInternalBillingEnabled } from "../billing/config";

export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
}

export interface SubscriptionSyncResult {
  status: "pro" | "pending" | "unavailable";
  tier: "free" | "pro";
  checkedAt: number;
  message?: string;
}

const SESSION_KEY = "filedit.auth.session.v1";

export function readAuthUser(): AuthUser | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (typeof parsed.id === "string" && parsed.id.trim() && typeof parsed.email === "string" && parsed.email.trim()) {
      return {
        id: parsed.id.trim(),
        email: parsed.email.trim(),
        ...(typeof parsed.displayName === "string" && parsed.displayName.trim()
          ? { displayName: parsed.displayName.trim() }
          : {}),
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

async function deriveStableUserId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (typeof globalThis.crypto?.subtle?.digest === "function") {
    const hash = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`filedit-user:${normalized}`)
    );
    const bytes = new Uint8Array(hash).slice(0, 8);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `usr_${hex}`;
  }
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `usr_${globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  }
  return `usr_${Date.now().toString(36)}`;
}

export async function signInLocalSession(email: string, customUserId?: string): Promise<AuthUser> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Invalid email address.");
  }
  const id = customUserId?.trim() || (await deriveStableUserId(cleanEmail));
  const user: AuthUser = { id, email: cleanEmail };
  try {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    }
  } catch {
    // ignore storage errors
  }
  return user;
}

export function signOutLocalSession(): void {
  try {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isConfiguredBackendApiUrl(rawUrl?: string): string | null {
  const url = rawUrl?.trim().replace(/\/+$/, "");
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (/yourdomain\.com|example\.com/i.test(parsed.hostname)) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Re-synchronizes subscription entitlement from trusted providers/backend only.
 * NEVER unlocks Pro from `?checkout=success` or client-side `checkout.completed` events.
 */
export async function refetchUserProfileAndSubscription(
  user: AuthUser | null
): Promise<SubscriptionSyncResult> {
  const checkedAt = Date.now();

  const localProviderState = await licenseManager.syncProviders();
  if (localProviderState.tier === "pro") {
    return { status: "pro", tier: "pro", checkedAt };
  }

  const apiBase = isConfiguredBackendApiUrl(import.meta.env.VITE_API_BASE_URL);
  if (apiBase && isInternalBillingEnabled && user?.id) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      // TODO(Phase 3): Replace with authenticated `/v1/me` + `/v1/billing/subscription` backed by verified Paddle webhooks.
      const resp = await fetch(
        `${apiBase}/v1/billing/subscription?userId=${encodeURIComponent(user.id)}`,
        {
          method: "GET",
          credentials: "include",
          signal: controller.signal,
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as { tier?: string; status?: string };
        if (data.tier === "pro" && data.status !== "canceled") {
          return { status: "pro", tier: "pro", checkedAt: Date.now() };
        }
      }
    } catch {
      return {
        status: "pending",
        tier: "free",
        checkedAt: Date.now(),
        message: "Chưa kết nối được máy chủ xác nhận thanh toán.",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // TODO(Phase 3): Hook up real backend user profile & subscription polling once Paddle webhook endpoint is deployed.
  return {
    status: "pending",
    tier: "free",
    checkedAt: Date.now(),
  };
}
