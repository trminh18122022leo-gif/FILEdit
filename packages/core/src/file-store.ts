import type { FileRef, FileStore } from "@filedit/plugin-sdk";

function makeId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `file-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function safeExtFromName(name: string): string {
  const m = name.match(/(\.[A-Za-z0-9]{1,10})$/);
  return m ? m[1]!.toLowerCase() : ".bin";
}

/**
 * In-memory FileStore for Node/Vitest and safe fallback.
 */
export class MemoryFileStore implements FileStore {
  private readonly refs = new Map<string, FileRef>();
  private readonly blobs = new Map<string, Uint8Array>();

  async put(name: string, mime: string, bytes: Uint8Array): Promise<FileRef> {
    const id = makeId();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const ref: FileRef = { id, name, mime, size: copy.byteLength, createdAt: Date.now() };
    this.refs.set(id, ref);
    this.blobs.set(id, copy);
    return ref;
  }

  async getBytes(ref: FileRef): Promise<Uint8Array> {
    const data = this.blobs.get(ref.id);
    if (!data) {
      throw new Error(`FileRef not found in MemoryFileStore: ${ref.id}`);
    }
    return data;
  }

  async delete(ref: FileRef): Promise<void> {
    this.refs.delete(ref.id);
    this.blobs.delete(ref.id);
  }

  async list(): Promise<FileRef[]> {
    return Array.from(this.refs.values());
  }

  async clear(): Promise<void> {
    this.refs.clear();
    this.blobs.clear();
  }
}

/**
 * Browser OPFS FileStore — stores bytes outside JS heap/React state.
 */
export class OpfsFileStore implements FileStore {
  private readonly refs = new Map<string, FileRef>();
  private readonly dirName = "filedit-temp";

  private async getDir(): Promise<FileSystemDirectoryHandle> {
    const root = await navigator.storage.getDirectory();
    return root.getDirectoryHandle(this.dirName, { create: true });
  }

  async put(name: string, mime: string, bytes: Uint8Array): Promise<FileRef> {
    const id = makeId();
    const dir = await this.getDir();
    const handle = await dir.getFileHandle(`${id}${safeExtFromName(name)}`, { create: true });
    const writable = await handle.createWritable();
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    await writable.write(buf);
    await writable.close();

    const ref: FileRef = { id, name, mime, size: bytes.byteLength, createdAt: Date.now() };
    this.refs.set(id, ref);
    return ref;
  }

  async getBytes(ref: FileRef): Promise<Uint8Array> {
    const dir = await this.getDir();
    const handle = await dir.getFileHandle(`${ref.id}${safeExtFromName(ref.name)}`);
    const file = await handle.getFile();
    return new Uint8Array(await file.arrayBuffer());
  }

  async delete(ref: FileRef): Promise<void> {
    const dir = await this.getDir();
    try {
      await dir.removeEntry(`${ref.id}${safeExtFromName(ref.name)}`);
    } catch {
      // already deleted
    }
    this.refs.delete(ref.id);
  }

  async list(): Promise<FileRef[]> {
    return Array.from(this.refs.values());
  }

  async clear(): Promise<void> {
    const items = await this.list();
    for (const ref of items) {
      await this.delete(ref);
    }
    // Also remove any orphaned temp files left behind by prior crashed/reloaded tabs
    try {
      const dir = await this.getDir();
      const iter = (dir as unknown as { keys?: () => AsyncIterable<string> }).keys;
      if (typeof iter === "function") {
        const orphans: string[] = [];
        for await (const entryName of iter.call(dir)) {
          orphans.push(entryName);
        }
        for (const name of orphans) {
          try {
            await dir.removeEntry(name);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // OPFS directory iteration unavailable
    }
  }
}

/**
 * Browser IndexedDB fallback FileStore when OPFS is unavailable.
 */
export class IndexedDbFileStore implements FileStore {
  private readonly dbName = "filedit-file-store";
  private readonly storeName = "files";
  private readonly refs = new Map<string, FileRef>();

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(this.storeName)) {
          req.result.createObjectStore(this.storeName);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async put(name: string, mime: string, bytes: Uint8Array): Promise<FileRef> {
    const id = makeId();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const db = await this.openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(this.storeName, "readwrite");
      tx.objectStore(this.storeName).put(copy, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const ref: FileRef = { id, name, mime, size: copy.byteLength, createdAt: Date.now() };
    this.refs.set(id, ref);
    return ref;
  }

  async getBytes(ref: FileRef): Promise<Uint8Array> {
    const db = await this.openDb();
    return new Promise<Uint8Array>((resolve, reject) => {
      const tx = db.transaction(this.storeName, "readonly");
      const req = tx.objectStore(this.storeName).get(ref.id);
      req.onsuccess = () => {
        const result = req.result as Uint8Array | undefined;
        if (!result) reject(new Error(`FileRef missing in IndexedDB: ${ref.id}`));
        else resolve(result);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async delete(ref: FileRef): Promise<void> {
    const db = await this.openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(this.storeName, "readwrite");
      tx.objectStore(this.storeName).delete(ref.id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    this.refs.delete(ref.id);
  }

  async list(): Promise<FileRef[]> {
    return Array.from(this.refs.values());
  }

  async clear(): Promise<void> {
    const db = await this.openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(this.storeName, "readwrite");
      tx.objectStore(this.storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    this.refs.clear();
  }
}

/**
 * Tauri v2 Desktop FileStore — delegates to Rust safe temp commands (`app_data_dir/temp`).
 * Never writes to process.cwd() (Rule 2).
 */
export class TauriFileStore implements FileStore {
  private readonly refs = new Map<string, FileRef>();

  private filenameFor(id: string, name: string): string {
    return `${id}${safeExtFromName(name)}`;
  }

  async put(name: string, mime: string, bytes: Uint8Array): Promise<FileRef> {
    const { invoke } = await import("@tauri-apps/api/core");
    const id = makeId();
    const safeName = this.filenameFor(id, name);
    await invoke("write_temp_file", {
      filename: safeName,
      bytes: Array.from(bytes),
    });
    const ref: FileRef = { id, name, mime, size: bytes.byteLength, createdAt: Date.now() };
    this.refs.set(id, ref);
    return ref;
  }

  async getBytes(ref: FileRef): Promise<Uint8Array> {
    const { invoke } = await import("@tauri-apps/api/core");
    const safeName = this.filenameFor(ref.id, ref.name);
    const data = await invoke<number[]>("read_temp_file", { filename: safeName });
    return new Uint8Array(data);
  }

  async delete(ref: FileRef): Promise<void> {
    const { invoke } = await import("@tauri-apps/api/core");
    const safeName = this.filenameFor(ref.id, ref.name);
    await invoke("delete_temp_file", { filename: safeName });
    this.refs.delete(ref.id);
  }

  async list(): Promise<FileRef[]> {
    return Array.from(this.refs.values());
  }

  async clear(): Promise<void> {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("cleanup_temp_dir");
    this.refs.clear();
  }
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in (window as unknown as Record<string, unknown>)
  );
}

export function createFileStore(): FileStore {
  if (isTauriRuntime()) {
    return new TauriFileStore();
  }
  if (typeof navigator !== "undefined" && typeof navigator.storage?.getDirectory === "function") {
    return new OpfsFileStore();
  }
  if (typeof indexedDB !== "undefined") {
    return new IndexedDbFileStore();
  }
  return new MemoryFileStore();
}
