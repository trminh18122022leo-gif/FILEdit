import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PresetStore, stripSensitiveOptions } from "../presets";

class MockStorage implements Storage {
  private readonly map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

describe("PresetStore security — zero plaintext passwords in localStorage (P0-P1-01)", () => {
  const origStorage = (globalThis as { localStorage?: Storage }).localStorage;

  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = new MockStorage();
  });

  afterEach(() => {
    if (origStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = origStorage;
    }
  });

  it("strips userPassword, ownerPassword, password, wifiPassword, secret, passphrase before saving", () => {
    const store = new PresetStore();
    const def = store.saveDefault("security.protect", {
      userPassword: "UserSecret!2026",
      ownerPassword: "OwnerSecret!2026",
      allowPrint: "low",
      allowExtract: false,
    });
    expect(def.options).toEqual({ allowPrint: "low", allowExtract: false });

    const named = store.saveNamed("pdf.qr-code", "WiFi Office", {
      wifiSsid: "FILEdit-Office",
      wifiPassword: "WifiPassword99!",
      password: "PlainPassword!",
      passphrase: "My secret passphrase",
      secret: "TopSecret",
      nested: { apiKey: "sk-12345", keepMe: true },
    });
    expect(named.options).toEqual({
      wifiSsid: "FILEdit-Office",
      nested: { keepMe: true },
    });

    const raw = globalThis.localStorage.getItem("filedit.presets.v1") ?? "";
    for (const forbidden of [
      "UserSecret!2026",
      "OwnerSecret!2026",
      "WifiPassword99!",
      "PlainPassword!",
      "My secret passphrase",
      "TopSecret",
      "sk-12345",
      "userPassword",
      "ownerPassword",
      "wifiPassword",
      "passphrase",
      "apiKey",
    ]) {
      expect(raw).not.toContain(forbidden);
    }
  });

  it("automatically scrubs legacy polluted presets on load and rewrites localStorage", () => {
    const polluted = [
      {
        id: "default:security.protect",
        toolId: "security.protect",
        name: "Mặc định",
        isDefault: true,
        updatedAt: Date.now(),
        options: {
          userPassword: "LeakedOldPassword!",
          wifiPassword: "LeakedWifiPassword!",
          allowPrint: "full",
        },
      },
    ];
    globalThis.localStorage.setItem("filedit.presets.v1", JSON.stringify(polluted));

    const store = new PresetStore();
    expect(store.getDefault("security.protect")?.options).toEqual({ allowPrint: "full" });

    const rawAfter = globalThis.localStorage.getItem("filedit.presets.v1") ?? "";
    expect(rawAfter).not.toContain("LeakedOldPassword!");
    expect(rawAfter).not.toContain("LeakedWifiPassword!");
    expect(rawAfter).not.toContain("userPassword");
    expect(rawAfter).not.toContain("wifiPassword");
  });

  it("strips p12Base64, pfx, pkcs12, privateKey, cert, certificate and password for sign.digital (P0-P2-02)", () => {
    const store = new PresetStore();
    const def = store.saveDefault("sign.digital", {
      p12Base64: "FAKE_SECRET_P12",
      password: "123",
      reason: "Test",
    });
    expect(def.options).toEqual({ reason: "Test" });

    const raw = globalThis.localStorage.getItem("filedit.presets.v1") ?? "";
    expect(raw).toContain("Test");
    for (const forbidden of ["p12Base64", "FAKE_SECRET_P12", "password", "123"]) {
      expect(raw).not.toContain(forbidden);
    }

    // Legacy polluted entries must also be scrubbed on load
    const polluted = [
      {
        id: "default:sign.digital",
        toolId: "sign.digital",
        name: "Mặc định",
        isDefault: true,
        updatedAt: Date.now(),
        options: {
          p12Base64: "OLD_LEAKED_P12",
          pfxData: "OLD_PFX",
          privateKey: "OLD_PRIV_KEY",
          certificatePem: "OLD_CERT",
          pkcs12Blob: "OLD_PKCS12",
          reason: "Legacy",
        },
      },
    ];
    globalThis.localStorage.setItem("filedit.presets.v1", JSON.stringify(polluted));
    const reloaded = new PresetStore();
    expect(reloaded.getDefault("sign.digital")?.options).toEqual({ reason: "Legacy" });

    const rawAfter = globalThis.localStorage.getItem("filedit.presets.v1") ?? "";
    for (const forbidden of [
      "p12Base64",
      "OLD_LEAKED_P12",
      "pfxData",
      "OLD_PFX",
      "privateKey",
      "OLD_PRIV_KEY",
      "certificatePem",
      "OLD_CERT",
      "pkcs12Blob",
      "OLD_PKCS12",
    ]) {
      expect(rawAfter).not.toContain(forbidden);
    }
  });

  it("respects extraSensitiveKeys supplied by Zod password fields", () => {
    const { sanitized, stripped } = stripSensitiveOptions(
      { customAuth: "hidden-value", pageSize: "A4" },
      new Set(["customAuth"])
    );
    expect(stripped).toBe(true);
    expect(sanitized).toEqual({ pageSize: "A4" });
  });
});
