import { assertValidManifest, type Category, type ToolManifest, type ToolPlugin } from "@filedit/plugin-sdk";

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export class PluginRegistry {
  private readonly plugins = new Map<string, ToolPlugin<unknown>>();

  register<O>(plugin: ToolPlugin<O>): this {
    assertValidManifest(plugin.manifest);
    if (this.plugins.has(plugin.manifest.id)) {
      throw new Error(`Duplicate tool id registered: ${plugin.manifest.id}`);
    }
    this.plugins.set(plugin.manifest.id, plugin as ToolPlugin<unknown>);
    return this;
  }

  registerAll(list: ReadonlyArray<ToolPlugin<unknown>>): this {
    for (const plugin of list) {
      this.register(plugin);
    }
    return this;
  }

  get(id: string): ToolPlugin<unknown> | undefined {
    return this.plugins.get(id);
  }

  getAll(): ToolPlugin<unknown>[] {
    return Array.from(this.plugins.values());
  }

  getManifests(): ToolManifest[] {
    return this.getAll().map((p) => p.manifest);
  }

  byCategory(category: Category): ToolPlugin<unknown>[] {
    return this.getAll().filter((p) => p.manifest.category === category);
  }

  matchMime(mime: string): ToolPlugin<unknown>[] {
    const normalized = mime.toLowerCase();
    return this.getAll().filter((p) =>
      p.manifest.inputs.accept.some((a) => {
        const lower = a.toLowerCase();
        if (lower === "*/*") return true;
        if (lower.endsWith("/*")) {
          return normalized.startsWith(lower.slice(0, -1));
        }
        return lower === normalized;
      })
    );
  }

  search(query: string): ToolPlugin<unknown>[] {
    const q = normalizeSearchText(query);
    if (!q) return this.getAll();
    const tokens = q.split(" ");
    return this.getAll().filter((p) => {
      const m = p.manifest;
      const haystack = normalizeSearchText(
        [m.id, m.name.vi, m.name.en, m.description.vi, m.description.en, ...m.keywords].join(" ")
      );
      return tokens.every((tok) => haystack.includes(tok));
    });
  }
}

export function createRegistry(plugins: ReadonlyArray<ToolPlugin<unknown>> = []): PluginRegistry {
  return new PluginRegistry().registerAll(plugins);
}
