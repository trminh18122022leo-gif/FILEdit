import type { EditorObject } from "@filedit/tools-pdf/editor-model";

export interface EditorDraftPayload {
  key: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  savedAt: number;
  objects: EditorObject[];
}

const OPFS_DIR_NAME = "filedit-editor-drafts";
const IDB_NAME = "filedit-editor-drafts";
const IDB_STORE = "drafts";
const memoryFallback = new Map<string, string>();

function sanitizeKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || "draft";
}

export function makeEditorDraftKey(file: {
  name: string;
  size: number;
  lastModified?: number;
}): string {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  return sanitizeKey(`ed_${safeName}_${file.size}_${file.lastModified ?? 0}`);
}

async function getOpfsDraftDir(): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (typeof navigator === "undefined" || typeof navigator.storage?.getDirectory !== "function") {
      return null;
    }
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(OPFS_DIR_NAME, { create: true });
  } catch {
    return null;
  }
}

function openDraftIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Persists editor crash-recovery draft outside JS heap / `process.cwd()` (Rule 2).
 * Uses a dedicated OPFS directory (`filedit-editor-drafts`) separate from temp cleanup,
 * falling back to IndexedDB or memory when OPFS is unavailable.
 */
export async function saveEditorDraft(key: string, payload: EditorDraftPayload): Promise<void> {
  const safeKey = sanitizeKey(key);
  const json = JSON.stringify(payload);

  const dir = await getOpfsDraftDir();
  let savedAny = false;
  if (dir) {
    try {
      const handle = await dir.getFileHandle(`${safeKey}.json`, { create: true });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      savedAny = true;
    } catch {
      // fall through to IndexedDB mirror
    }
  }

  // Always mirror to IndexedDB so tab teardown mid-OPFS-write never loses a saved draft
  const db = await openDraftIdb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(json, safeKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      savedAny = true;
    } catch {
      // fall through to memory fallback if nothing persisted
    }
  }

  if (!savedAny) {
    memoryFallback.set(safeKey, json);
  }
}

export async function loadEditorDraft(key: string): Promise<EditorDraftPayload | null> {
  const safeKey = sanitizeKey(key);
  let raw: string | null = null;

  const dir = await getOpfsDraftDir();
  if (dir) {
    try {
      const handle = await dir.getFileHandle(`${safeKey}.json`);
      const file = await handle.getFile();
      raw = await file.text();
    } catch {
      // not found in OPFS
    }
  }

  const tryParse = (str: string | null): EditorDraftPayload | null => {
    if (!str) return null;
    try {
      const parsed = JSON.parse(str) as EditorDraftPayload;
      if (!parsed || !Array.isArray(parsed.objects)) return null;
      return parsed;
    } catch {
      return null;
    }
  };

  let parsed = tryParse(raw);
  if (parsed) return parsed;

  const db = await openDraftIdb();
  if (db) {
    try {
      const idbRaw = await new Promise<string | null>((resolve) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(safeKey);
        req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
        req.onerror = () => resolve(null);
      });
      parsed = tryParse(idbRaw);
      if (parsed) return parsed;
    } catch {
      // fall through to memory
    }
  }

  return tryParse(memoryFallback.get(safeKey) ?? null);
}

export async function deleteEditorDraft(key: string): Promise<void> {
  const safeKey = sanitizeKey(key);

  const dir = await getOpfsDraftDir();
  if (dir) {
    try {
      await dir.removeEntry(`${safeKey}.json`);
    } catch {
      // already gone
    }
  }

  const db = await openDraftIdb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(safeKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore
    }
  }

  memoryFallback.delete(safeKey);
}
