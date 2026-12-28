import { describe, expect, it } from "vitest";
import {
  computeSnapGuides,
  EditorHistoryManager,
  parseEditorObjects,
  serializeEditorObjects,
  type EditorObject,
} from "../shared/editor-model";

function makeText(id: string, pageNumber = 1, x = 40, y = 40, label = id): EditorObject {
  return {
    id,
    type: "text",
    pageNumber,
    zIndex: 0,
    x,
    y,
    width: 120,
    height: 24,
    rotation: 0,
    opacity: 1,
    text: label,
    fontFamily: "be-vietnam-pro",
    fontSize: 12,
    bold: false,
    color: "#1C1917",
  };
}

describe("EditorHistoryManager (Command Pattern) & helpers", () => {
  it("supports >= 50 consecutive Undo and Redo steps accurately", () => {
    const history = new EditorHistoryManager([], 100);
    for (let i = 1; i <= 60; i++) {
      history.addObject(makeText(`t-${i}`, 1, 20 + i, 30 + i, `Bước ${i}`));
    }
    expect(history.undoCount()).toBe(60);
    expect(history.getObjects()).toHaveLength(60);

    for (let i = 60; i >= 1; i--) {
      history.undo();
      expect(history.getObjects()).toHaveLength(i - 1);
    }
    expect(history.canUndo()).toBe(false);
    expect(history.redoCount()).toBe(60);

    for (let i = 1; i <= 60; i++) {
      history.redo();
      expect(history.getObjects()).toHaveLength(i);
    }
    expect(history.canRedo()).toBe(false);
    expect(history.getObjects()[59]?.id).toBe("t-60");
  });

  it("caps history at maxSteps (100) without losing latest state", () => {
    const history = new EditorHistoryManager([], 100);
    for (let i = 1; i <= 115; i++) {
      history.addObject(makeText(`n-${i}`));
    }
    expect(history.undoCount()).toBe(100);
    expect(history.getObjects()).toHaveLength(115);
  });

  it("handles z-index reorder, update rotation, cross-page paste, and delete", () => {
    const history = new EditorHistoryManager();
    history.addObject(makeText("a", 1, 10, 10));
    history.addObject(makeText("b", 1, 20, 20));
    history.addObject(makeText("c", 1, 30, 30));

    history.reorderObject("a", "front");
    expect(history.getPageObjects(1).map((o) => o.id)).toEqual(["b", "c", "a"]);

    history.reorderObject("a", "backward");
    expect(history.getPageObjects(1).map((o) => o.id)).toEqual(["b", "a", "c"]);

    history.undo();
    expect(history.getPageObjects(1).map((o) => o.id)).toEqual(["b", "c", "a"]);

    history.updateObject("a", { rotation: 37 });
    expect(history.getObjects().find((o) => o.id === "a")?.rotation).toBe(37);

    const src = history.getObjects().filter((o) => o.id === "a");
    const { pastedIds } = history.pasteObjectsToPage(src, 2, 12, () => "a-p2");
    expect(pastedIds).toEqual(["a-p2"]);
    expect(history.getPageObjects(2)[0]?.pageNumber).toBe(2);
    expect(history.getPageObjects(2)[0]?.x).toBe(22);

    history.deleteObjects(["b"]);
    expect(history.getPageObjects(1).map((o) => o.id)).toEqual(["c", "a"]);
  });

  it("computes snap guidelines to page center and sibling edges", () => {
    const snapCenter = computeSnapGuides(
      { x: 247, y: 100, width: 100, height: 40 },
      [],
      595,
      842,
      6
    );
    expect(snapCenter.snappedX).toBeCloseTo(247.5, 1);
    expect(snapCenter.guides.some((g) => g.orientation === "vertical")).toBe(true);

    const snapSibling = computeSnapGuides(
      { x: 52, y: 204, width: 80, height: 30 },
      [{ x: 50, y: 200, width: 80, height: 30 }],
      595,
      842,
      6
    );
    expect(snapSibling.snappedX).toBe(50);
    expect(snapSibling.snappedY).toBe(200);
  });

  it("round-trips serialized editor objects via Zod", () => {
    const items: EditorObject[] = [makeText("x1", 1, 10, 20, "Tiếng Việt ặ ữ ỳ ẵ Đ đ")];
    const json = serializeEditorObjects(items);
    expect(parseEditorObjects(json)).toEqual(items);
  });
});
