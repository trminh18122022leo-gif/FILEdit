import { z } from "zod";

export const stampPresetSchema = z.enum(["approved", "draft", "confidential", "custom"]);
export type StampPreset = z.infer<typeof stampPresetSchema>;

export const STAMP_PRESET_LABELS: Record<Exclude<StampPreset, "custom">, { vi: string; en: string; color: string }> = {
  approved: { vi: "Đã duyệt", en: "APPROVED", color: "#15803D" },
  draft: { vi: "Bản nháp", en: "DRAFT", color: "#B45309" },
  confidential: { vi: "Bảo mật", en: "CONFIDENTIAL", color: "#B91C1C" },
};

const baseObjectFields = {
  id: z.string().min(1),
  pageNumber: z.number().int().min(1),
  zIndex: z.number().int().default(0),
  /** Top-left origin PDF points (matching Konva/Canvas coordinates). */
  x: z.number(),
  y: z.number(),
  width: z.number().min(0),
  height: z.number().min(0),
  /** Clockwise rotation in degrees around the object center. */
  rotation: z.number().default(0),
  opacity: z.number().min(0).max(1).default(1),
};

export const editorPointSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const editorObjectSchema = z.discriminatedUnion("type", [
  z.object({
    ...baseObjectFields,
    type: z.literal("text"),
    text: z.string(),
    fontFamily: z.enum(["be-vietnam-pro", "noto-sans"]).default("be-vietnam-pro"),
    fontSize: z.number().min(4).max(200).default(14),
    bold: z.boolean().default(false),
    color: z.string().default("#1C1917"),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("image"),
    dataUrl: z.string().min(1),
    alt: z.string().default(""),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("rect"),
    strokeColor: z.string().default("#D97757"),
    fillColor: z.string().optional(),
    strokeWidth: z.number().min(0).max(40).default(2),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("circle"),
    strokeColor: z.string().default("#D97757"),
    fillColor: z.string().optional(),
    strokeWidth: z.number().min(0).max(40).default(2),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("line"),
    strokeColor: z.string().default("#1C1917"),
    strokeWidth: z.number().min(0.5).max(40).default(2),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("arrow"),
    strokeColor: z.string().default("#D97757"),
    strokeWidth: z.number().min(0.5).max(40).default(2.5),
    headSize: z.number().min(4).max(60).default(10),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("freehand"),
    points: z.array(editorPointSchema).min(2),
    strokeColor: z.string().default("#1C1917"),
    strokeWidth: z.number().min(0.5).max(40).default(2),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("highlight"),
    color: z.string().default("#FACC15"),
    opacity: z.number().min(0.05).max(0.95).default(0.35),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("underline"),
    color: z.string().default("#2563EB"),
    strokeWidth: z.number().min(0.5).max(20).default(1.5),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("strikeout"),
    color: z.string().default("#DC2626"),
    strokeWidth: z.number().min(0.5).max(20).default(1.5),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("note"),
    text: z.string(),
    color: z.string().default("#FEF08A"),
    author: z.string().default("FILEdit"),
  }),
  z.object({
    ...baseObjectFields,
    type: z.literal("stamp"),
    preset: stampPresetSchema.default("approved"),
    customLabel: z.string().default(""),
    color: z.string().default("#15803D"),
  }),
]);

export type EditorObject = z.infer<typeof editorObjectSchema>;

export const editorDocumentSchema = z.object({
  version: z.number().int().default(1),
  objects: z.array(editorObjectSchema),
});

export function serializeEditorObjects(objects: EditorObject[]): string {
  return JSON.stringify(objects);
}

export function parseEditorObjects(json: string): EditorObject[] {
  const trimmed = json.trim();
  if (!trimmed) return [];
  const raw = JSON.parse(trimmed) as unknown;
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && "objects" in raw
      ? (raw as { objects: unknown }).objects
      : [];
  return z.array(editorObjectSchema).parse(arr);
}

function cloneObject<T extends EditorObject>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function normalizeZIndices(objects: EditorObject[], pageNumber?: number): EditorObject[] {
  const out = objects.map((o) => cloneObject(o));
  const pages =
    pageNumber !== undefined
      ? [pageNumber]
      : Array.from(new Set(out.map((o) => o.pageNumber)));
  for (const p of pages) {
    const subset = out
      .filter((o) => o.pageNumber === p)
      .sort((a, b) => a.zIndex - b.zIndex);
    subset.forEach((item, idx) => {
      item.zIndex = idx;
    });
  }
  return out;
}

export interface EditorCommand {
  readonly label: string;
  execute(state: EditorObject[]): EditorObject[];
  undo(state: EditorObject[]): EditorObject[];
}

export type ReorderAction = "forward" | "backward" | "front" | "back";

/**
 * Command-pattern Undo/Redo history manager for `edit.editor` (>= 50 steps; default cap 100).
 */
export class EditorHistoryManager {
  private objects: EditorObject[] = [];
  private undoStack: EditorCommand[] = [];
  private redoStack: EditorCommand[] = [];
  readonly maxSteps: number;

  constructor(initialObjects: EditorObject[] = [], maxSteps = 100) {
    this.maxSteps = Math.max(50, maxSteps);
    this.objects = normalizeZIndices(initialObjects);
  }

  getObjects(): EditorObject[] {
    return this.objects.map((o) => cloneObject(o));
  }

  getPageObjects(pageNumber: number): EditorObject[] {
    return this.objects
      .filter((o) => o.pageNumber === pageNumber)
      .sort((a, b) => a.zIndex - b.zIndex)
      .map((o) => cloneObject(o));
  }

  replaceAll(objects: EditorObject[], clearHistory = true): void {
    this.objects = normalizeZIndices(objects);
    if (clearHistory) {
      this.undoStack = [];
      this.redoStack = [];
    }
  }

  execute(command: EditorCommand): EditorObject[] {
    this.objects = command.execute(this.objects);
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxSteps) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    return this.getObjects();
  }

  addObject(obj: EditorObject): EditorObject[] {
    const nextZ =
      this.objects
        .filter((o) => o.pageNumber === obj.pageNumber)
        .reduce((max, o) => Math.max(max, o.zIndex), -1) + 1;
    const toInsert = cloneObject({ ...obj, zIndex: nextZ });
    const cmd: EditorCommand = {
      label: `add:${toInsert.type}`,
      execute: (state) => normalizeZIndices([...state, toInsert], toInsert.pageNumber),
      undo: (state) => normalizeZIndices(state.filter((o) => o.id !== toInsert.id), toInsert.pageNumber),
    };
    return this.execute(cmd);
  }

  updateObject(id: string, patch: Partial<EditorObject>): EditorObject[] {
    const existing = this.objects.find((o) => o.id === id);
    if (!existing) return this.getObjects();
    const before = cloneObject(existing);
    const after = cloneObject({ ...existing, ...patch, id: existing.id, type: existing.type } as EditorObject);
    const cmd: EditorCommand = {
      label: `update:${existing.type}`,
      execute: (state) =>
        normalizeZIndices(
          state.map((o) => (o.id === id ? cloneObject(after) : o)),
          after.pageNumber
        ),
      undo: (state) =>
        normalizeZIndices(
          state.map((o) => (o.id === id ? cloneObject(before) : o)),
          before.pageNumber
        ),
    };
    return this.execute(cmd);
  }

  deleteObjects(ids: string[]): EditorObject[] {
    const idSet = new Set(ids);
    const removed = this.objects.filter((o) => idSet.has(o.id)).map((o) => cloneObject(o));
    if (removed.length === 0) return this.getObjects();
    const cmd: EditorCommand = {
      label: `delete:${removed.length}`,
      execute: (state) => normalizeZIndices(state.filter((o) => !idSet.has(o.id))),
      undo: (state) => normalizeZIndices([...state, ...removed.map((o) => cloneObject(o))]),
    };
    return this.execute(cmd);
  }

  reorderObject(id: string, action: ReorderAction): EditorObject[] {
    const target = this.objects.find((o) => o.id === id);
    if (!target) return this.getObjects();
    const beforeSnapshot = this.objects.map((o) => cloneObject(o));
    const pageItems = this.objects
      .filter((o) => o.pageNumber === target.pageNumber)
      .sort((a, b) => a.zIndex - b.zIndex);
    const idx = pageItems.findIndex((o) => o.id === id);
    if (idx === -1) return this.getObjects();

    let nextIdx = idx;
    if (action === "forward") nextIdx = Math.min(pageItems.length - 1, idx + 1);
    else if (action === "backward") nextIdx = Math.max(0, idx - 1);
    else if (action === "front") nextIdx = pageItems.length - 1;
    else if (action === "back") nextIdx = 0;

    if (nextIdx === idx) return this.getObjects();
    const reordered = [...pageItems];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, moved!);
    const zMap = new Map(reordered.map((o, i) => [o.id, i]));
    const afterSnapshot = this.objects.map((o) =>
      o.pageNumber === target.pageNumber
        ? cloneObject({ ...o, zIndex: zMap.get(o.id) ?? o.zIndex })
        : cloneObject(o)
    );

    const cmd: EditorCommand = {
      label: `reorder:${action}`,
      execute: () => afterSnapshot.map((o) => cloneObject(o)),
      undo: () => beforeSnapshot.map((o) => cloneObject(o)),
    };
    return this.execute(cmd);
  }

  pasteObjectsToPage(
    sourceObjects: EditorObject[],
    targetPage: number,
    offsetPt = 16,
    idFactory: () => string = () =>
      `obj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  ): { objects: EditorObject[]; pastedIds: string[] } {
    if (sourceObjects.length === 0) {
      return { objects: this.getObjects(), pastedIds: [] };
    }
    const baseZ =
      this.objects
        .filter((o) => o.pageNumber === targetPage)
        .reduce((max, o) => Math.max(max, o.zIndex), -1) + 1;
    const copies = sourceObjects.map((src, i) => {
      const copy = cloneObject(src);
      copy.id = idFactory();
      copy.pageNumber = targetPage;
      copy.x += offsetPt;
      copy.y += offsetPt;
      copy.zIndex = baseZ + i;
      if (copy.type === "freehand") {
        copy.points = copy.points.map((pt) => ({ x: pt.x + offsetPt, y: pt.y + offsetPt }));
      }
      return copy;
    });
    const pastedIds = copies.map((c) => c.id);
    const pastedSet = new Set(pastedIds);
    const cmd: EditorCommand = {
      label: `paste:${copies.length}`,
      execute: (state) => normalizeZIndices([...state, ...copies.map((c) => cloneObject(c))], targetPage),
      undo: (state) => normalizeZIndices(state.filter((o) => !pastedSet.has(o.id)), targetPage),
    };
    return { objects: this.execute(cmd), pastedIds };
  }

  undo(): EditorObject[] {
    const cmd = this.undoStack.pop();
    if (!cmd) return this.getObjects();
    this.objects = cmd.undo(this.objects);
    this.redoStack.push(cmd);
    return this.getObjects();
  }

  redo(): EditorObject[] {
    const cmd = this.redoStack.pop();
    if (!cmd) return this.getObjects();
    this.objects = cmd.execute(this.objects);
    this.undoStack.push(cmd);
    return this.getObjects();
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undoCount(): number {
    return this.undoStack.length;
  }

  redoCount(): number {
    return this.redoStack.length;
  }
}

export interface SnapGuide {
  orientation: "vertical" | "horizontal";
  position: number;
}

export interface SnapResult {
  snappedX: number;
  snappedY: number;
  guides: SnapGuide[];
}

/**
 * Computes alignment & snap guidelines against page center/margins and sibling objects.
 */
export function computeSnapGuides(
  moving: { x: number; y: number; width: number; height: number },
  others: ReadonlyArray<{ x: number; y: number; width: number; height: number }>,
  pageWidth: number,
  pageHeight: number,
  threshold = 6
): SnapResult {
  const vTargets: number[] = [0, 36, pageWidth / 2, pageWidth - 36, pageWidth];
  const hTargets: number[] = [0, 36, pageHeight / 2, pageHeight - 36, pageHeight];

  for (const o of others) {
    vTargets.push(o.x, o.x + o.width / 2, o.x + o.width);
    hTargets.push(o.y, o.y + o.height / 2, o.y + o.height);
  }

  const movingV = [
    { offset: 0, value: moving.x },
    { offset: moving.width / 2, value: moving.x + moving.width / 2 },
    { offset: moving.width, value: moving.x + moving.width },
  ];
  const movingH = [
    { offset: 0, value: moving.y },
    { offset: moving.height / 2, value: moving.y + moving.height / 2 },
    { offset: moving.height, value: moving.y + moving.height },
  ];

  let bestDx = Infinity;
  let bestVPos: number | null = null;
  for (const m of movingV) {
    for (const t of vTargets) {
      const d = t - m.value;
      if (Math.abs(d) <= threshold && Math.abs(d) < Math.abs(bestDx)) {
        bestDx = d;
        bestVPos = t;
      }
    }
  }

  let bestDy = Infinity;
  let bestHPos: number | null = null;
  for (const m of movingH) {
    for (const t of hTargets) {
      const d = t - m.value;
      if (Math.abs(d) <= threshold && Math.abs(d) < Math.abs(bestDy)) {
        bestDy = d;
        bestHPos = t;
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (bestVPos !== null) guides.push({ orientation: "vertical", position: bestVPos });
  if (bestHPos !== null) guides.push({ orientation: "horizontal", position: bestHPos });

  return {
    snappedX: bestVPos !== null ? moving.x + bestDx : moving.x,
    snappedY: bestHPos !== null ? moving.y + bestDy : moving.y,
    guides,
  };
}
