import {
  assertValidManifest,
  type Category,
  type ToolDescriptor,
  type ToolManifest,
  type ToolPlugin,
} from "@filedit/plugin-sdk";

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type PackageLoader = () => Promise<ReadonlyArray<ToolPlugin<unknown>>>;

export class PluginRegistry {
  private readonly descriptors = new Map<string, ToolDescriptor<unknown>>();
  private readonly plugins = new Map<string, ToolPlugin<unknown>>();
  private readonly loaders = new Map<string, () => Promise<ToolPlugin<unknown>>>();
  private readonly packageLoadPromises = new Map<PackageLoader, Promise<void>>();

  register<O>(plugin: ToolPlugin<O>): this {
    assertValidManifest(plugin.manifest);
    const id = plugin.manifest.id;
    if (this.descriptors.has(id)) {
      throw new Error(`Duplicate tool id registered: ${id}`);
    }
    this.descriptors.set(id, plugin as ToolDescriptor<unknown>);
    this.plugins.set(id, plugin as ToolPlugin<unknown>);
    return this;
  }

  registerAll(list: ReadonlyArray<ToolPlugin<unknown>>): this {
    for (const plugin of list) {
      this.register(plugin);
    }
    return this;
  }

  registerDescriptor<O>(
    descriptor: ToolDescriptor<O>,
    loader?: () => Promise<ToolPlugin<O>>
  ): this {
    assertValidManifest(descriptor.manifest);
    const id = descriptor.manifest.id;
    if (this.descriptors.has(id)) {
      throw new Error(`Duplicate tool id registered: ${id}`);
    }
    this.descriptors.set(id, descriptor as ToolDescriptor<unknown>);
    if (loader) {
      this.loaders.set(id, async () => {
        const plugin = (await loader()) as ToolPlugin<unknown>;
        assertValidManifest(plugin.manifest);
        this.plugins.set(plugin.manifest.id, plugin);
        return plugin;
      });
    }
    return this;
  }

  /**
   * Register an entire plugin package using its engine-free descriptors
   * and an optional lazy dynamic loader so homepage UI avoids bundling engines.
   */
  registerPackage(
    descriptors: ReadonlyArray<ToolDescriptor<unknown>>,
    loadPackage?: PackageLoader
  ): this {
    const loadOnce = loadPackage
      ? async () => {
          let pending = this.packageLoadPromises.get(loadPackage);
          if (!pending) {
            pending = (async () => {
              const loaded = await loadPackage();
              for (const plugin of loaded) {
                assertValidManifest(plugin.manifest);
                this.plugins.set(plugin.manifest.id, plugin);
              }
            })();
            this.packageLoadPromises.set(loadPackage, pending);
          }
          await pending;
        }
      : undefined;

    for (const descriptor of descriptors) {
      assertValidManifest(descriptor.manifest);
      const id = descriptor.manifest.id;
      if (this.descriptors.has(id)) {
        throw new Error(`Duplicate tool id registered: ${id}`);
      }
      this.descriptors.set(id, descriptor);
      if (loadOnce) {
        this.loaders.set(id, async () => {
          await loadOnce();
          const resolved = this.plugins.get(id);
          if (!resolved) {
            throw new Error(`Package loader did not provide registered tool: ${id}`);
          }
          return resolved;
        });
      }
    }
    return this;
  }

  get(id: string): ToolPlugin<unknown> | undefined {
    return this.plugins.get(id);
  }

  getDescriptor(id: string): ToolDescriptor<unknown> | undefined {
    return this.descriptors.get(id);
  }

  getAll(): ToolPlugin<unknown>[] {
    return Array.from(this.plugins.values());
  }

  getDescriptors(): ToolDescriptor<unknown>[] {
    return Array.from(this.descriptors.values());
  }

  getManifests(): ToolManifest[] {
    return this.getDescriptors().map((d) => d.manifest);
  }

  async resolve(id: string): Promise<ToolPlugin<unknown>> {
    const cached = this.plugins.get(id);
    if (cached) return cached;

    const loader = this.loaders.get(id);
    if (!loader) {
      throw new Error(`Không tìm thấy plugin đã đăng ký: ${id}`);
    }
    return loader();
  }

  byCategory(category: Category): ToolDescriptor<unknown>[] {
    return this.getDescriptors().filter((d) => d.manifest.category === category);
  }

  matchMime(mime: string): ToolDescriptor<unknown>[] {
    const normalized = mime.toLowerCase();
    return this.getDescriptors().filter((d) =>
      d.manifest.inputs.accept.some((a) => {
        const lower = a.toLowerCase();
        if (lower === "*/*") return true;
        if (lower.endsWith("/*")) {
          return normalized.startsWith(lower.slice(0, -1));
        }
        return lower === normalized;
      })
    );
  }

  search(query: string): ToolDescriptor<unknown>[] {
    const q = normalizeSearchText(query);
    if (!q) return this.getDescriptors();
    const tokens = q.split(" ");
    return this.getDescriptors().filter((d) => {
      const m = d.manifest;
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
