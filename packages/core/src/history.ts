export interface TaskHistoryEntry {
  id: string;
  toolId: string;
  timestamp: number;
  inputCount: number;
  outputCount: number;
  totalOutputBytes: number;
  durationMs: number;
  status: "done" | "cancelled" | "error";
}

const DEFAULT_KEY = "filedit.taskHistory.v1";
const MAX_ENTRIES = 50;

/**
 * Local-only metadata Task History store.
 * Privacy rule: NEVER stores raw file paths, filenames, or document contents.
 */
export class TaskHistoryStore {
  private readonly storageKey: string;
  private entries: TaskHistoryEntry[] = [];

  constructor(storageKey = DEFAULT_KEY) {
    this.storageKey = storageKey;
    this.entries = this.load();
  }

  private load(): TaskHistoryEntry[] {
    try {
      if (typeof localStorage === "undefined") return [];
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as TaskHistoryEntry[]).slice(0, MAX_ENTRIES) : [];
    } catch {
      return [];
    }
  }

  private persist(): void {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(this.storageKey, JSON.stringify(this.entries));
      }
    } catch {
      // ignore quota errors
    }
  }

  list(): TaskHistoryEntry[] {
    return [...this.entries];
  }

  record(entry: Omit<TaskHistoryEntry, "id" | "timestamp">): TaskHistoryEntry {
    const item: TaskHistoryEntry = {
      ...entry,
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
    };
    this.entries = [item, ...this.entries].slice(0, MAX_ENTRIES);
    this.persist();
    return item;
  }

  clear(): void {
    this.entries = [];
    this.persist();
  }
}
