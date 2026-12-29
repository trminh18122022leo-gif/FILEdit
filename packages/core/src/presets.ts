export interface ToolPreset {
  id: string;
  toolId: string;
  name: string;
  options: Record<string, unknown>;
  isDefault: boolean;
  updatedAt: number;
}

const DEFAULT_KEY = "filedit.presets.v1";

/**
 * Matches any option key that may carry secrets or passwords (Rule 12 / P0-P1-01).
 */
export const SENSITIVE_OPTION_KEY_REGEX =
  /p12|pfx|pkcs12|privatekey|private_key|cert|certificate|passphrase|password|passwd|passcode|secret|token|apikey|api_key|^pin$/i;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

/**
 * Deeply removes sensitive keys (matching SENSITIVE_OPTION_KEY_REGEX or extraSensitiveKeys)
 * from a tool options object before saving to or reading from localStorage.
 */
export function stripSensitiveOptions(
  options: Record<string, unknown>,
  extraSensitiveKeys?: ReadonlySet<string>
): { sanitized: Record<string, unknown>; stripped: boolean } {
  let stripped = false;
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(options)) {
    if (SENSITIVE_OPTION_KEY_REGEX.test(key) || extraSensitiveKeys?.has(key)) {
      stripped = true;
      continue;
    }
    if (isPlainObject(value)) {
      const nested = stripSensitiveOptions(value, extraSensitiveKeys);
      if (nested.stripped) stripped = true;
      sanitized[key] = nested.sanitized;
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map((item) => {
        if (isPlainObject(item)) {
          const nested = stripSensitiveOptions(item, extraSensitiveKeys);
          if (nested.stripped) stripped = true;
          return nested.sanitized;
        }
        return item;
      });
    } else {
      sanitized[key] = value;
    }
  }

  return { sanitized, stripped };
}

/**
 * Local per-tool Preset store.
 * - Free tier: save/load 1 default preset per tool.
 * - Pro tier: save/manage multiple named advanced presets (enforced upfront — Rule 10).
 * - Security (Rule 12): NEVER persists passwords/secrets/passphrases to localStorage.
 */
export class PresetStore {
  private readonly storageKey: string;
  private items: ToolPreset[] = [];

  constructor(storageKey = DEFAULT_KEY) {
    this.storageKey = storageKey;
    this.items = this.load();
  }

  private load(): ToolPreset[] {
    try {
      if (typeof localStorage === "undefined") return [];
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];

      let needsRewrite = false;
      const cleaned: ToolPreset[] = [];
      for (const entry of parsed) {
        if (!isPlainObject(entry) || !isPlainObject(entry.options)) continue;
        const { sanitized, stripped } = stripSensitiveOptions(entry.options);
        if (stripped) needsRewrite = true;
        cleaned.push({
          id: String(entry.id ?? ""),
          toolId: String(entry.toolId ?? ""),
          name: String(entry.name ?? "Mặc định"),
          options: sanitized,
          isDefault: Boolean(entry.isDefault),
          updatedAt: typeof entry.updatedAt === "number" ? entry.updatedAt : Date.now(),
        });
      }

      if (needsRewrite) {
        localStorage.setItem(this.storageKey, JSON.stringify(cleaned));
      }
      return cleaned;
    } catch {
      return [];
    }
  }

  private persist(): void {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(this.storageKey, JSON.stringify(this.items));
      }
    } catch {
      // ignore quota errors
    }
  }

  getDefault(toolId: string): ToolPreset | undefined {
    return this.items.find((p) => p.toolId === toolId && p.isDefault);
  }

  listNamed(toolId: string): ToolPreset[] {
    return this.items.filter((p) => p.toolId === toolId && !p.isDefault);
  }

  saveDefault(
    toolId: string,
    options: Record<string, unknown>,
    extraSensitiveKeys?: ReadonlySet<string>
  ): ToolPreset {
    const { sanitized } = stripSensitiveOptions(options, extraSensitiveKeys);
    const existingIdx = this.items.findIndex((p) => p.toolId === toolId && p.isDefault);
    const preset: ToolPreset = {
      id: existingIdx >= 0 ? this.items[existingIdx]!.id : `default:${toolId}`,
      toolId,
      name: "Mặc định",
      options: sanitized,
      isDefault: true,
      updatedAt: Date.now(),
    };
    if (existingIdx >= 0) this.items[existingIdx] = preset;
    else this.items.push(preset);
    this.persist();
    return preset;
  }

  saveNamed(
    toolId: string,
    name: string,
    options: Record<string, unknown>,
    extraSensitiveKeys?: ReadonlySet<string>
  ): ToolPreset {
    const clean = name.trim();
    if (!clean) throw new Error("Tên Preset không được để trống.");
    const { sanitized } = stripSensitiveOptions(options, extraSensitiveKeys);
    const preset: ToolPreset = {
      id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      toolId,
      name: clean,
      options: sanitized,
      isDefault: false,
      updatedAt: Date.now(),
    };
    this.items.push(preset);
    this.persist();
    return preset;
  }

  remove(presetId: string): void {
    this.items = this.items.filter((p) => p.id !== presetId);
    this.persist();
  }

  clearDefault(toolId: string): void {
    this.items = this.items.filter((p) => !(p.toolId === toolId && p.isDefault));
    this.persist();
  }
}
