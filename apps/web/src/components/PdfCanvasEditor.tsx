import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Konva from "konva";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardPaste,
  Copy,
  Download,
  Highlighter,
  ImagePlus,
  Minus,
  MousePointer2,
  PenTool,
  Redo2,
  RotateCcw,
  Save,
  Square,
  Stamp,
  StickyNote,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist/types/src/display/api";
import { useI18n } from "@filedit/i18n";
import {
  computeSnapGuides,
  EditorHistoryManager,
  serializeEditorObjects,
  STAMP_PRESET_LABELS,
  type EditorObject,
  type SnapGuide,
  type StampPreset,
} from "@filedit/tools-pdf/editor-model";
import {
  deleteEditorDraft,
  loadEditorDraft,
  makeEditorDraftKey,
  saveEditorDraft,
  type EditorDraftPayload,
} from "../lib/editor-draft-store";

type EditorToolMode =
  | "select"
  | "text"
  | "image"
  | "rect"
  | "circle"
  | "line"
  | "arrow"
  | "freehand"
  | "highlight"
  | "underline"
  | "strikeout"
  | "note"
  | "stamp";

export interface PdfCanvasEditorProps {
  file: File;
  running: boolean;
  onExportPdf: (options: Record<string, unknown>) => void;
}

const AUTOSAVE_INTERVAL_MS = 10_000;

function makeObjId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `obj-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export default function PdfCanvasEditor({ file, running, onExportPdf }: PdfCanvasEditorProps) {
  const { locale } = useI18n();
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const stageHostRef = useRef<HTMLDivElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  const stageRef = useRef<Konva.Stage | null>(null);
  const objectLayerRef = useRef<Konva.Layer | null>(null);
  const guideLayerRef = useRef<Konva.Layer | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const historyRef = useRef<EditorHistoryManager>(new EditorHistoryManager([], 100));
  const clipboardRef = useRef<EditorObject[]>([]);
  const loadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const drawingFreehandRef = useRef<{ active: boolean; points: Array<{ x: number; y: number }>; line?: Konva.Line }>({
    active: false,
    points: [],
  });

  const [pdfReady, setPdfReady] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState({ width: 595.28, height: 841.89 });
  const [zoom, setZoom] = useState(1);
  const [openDurationMs, setOpenDurationMs] = useState<number | null>(null);

  const [toolMode, setToolMode] = useState<EditorToolMode>("select");
  const [objects, setObjects] = useState<EditorObject[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [activeGuides, setActiveGuides] = useState<SnapGuide[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  // Active style defaults
  const [fontFamily, setFontFamily] = useState<"be-vietnam-pro" | "noto-sans">("be-vietnam-pro");
  const [fontSize, setFontSize] = useState(16);
  const [activeColor, setActiveColor] = useState("#1C1917");
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [stampPreset, setStampPreset] = useState<StampPreset>("approved");
  const [customStampLabel, setCustomStampLabel] = useState("ĐÃ XEM");
  const [newTextInput, setNewTextInput] = useState("Nội dung tiếng Việt: ặ ữ ỳ ẵ Đ đ");

  // Autosave / recovery
  const draftKey = useMemo(() => makeEditorDraftKey(file), [file]);
  const [pendingDraft, setPendingDraft] = useState<EditorDraftPayload | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<string | null>(null);
  const objectsRef = useRef<EditorObject[]>([]);
  const numPagesRef = useRef(1);
  const lastSavedSignatureRef = useRef<string>("");

  useEffect(() => {
    objectsRef.current = objects;
  }, [objects]);
  useEffect(() => {
    numPagesRef.current = numPages;
  }, [numPages]);

  const syncFromHistory = useCallback(() => {
    const next = historyRef.current.getObjects();
    setObjects(next);
    setUndoCount(historyRef.current.undoCount());
    setRedoCount(historyRef.current.redoCount());
  }, []);

  const persistDraftNow = useCallback(async (force = false) => {
    if (objectsRef.current.length === 0) return;
    const sig = JSON.stringify(objectsRef.current);
    if (!force && sig === lastSavedSignatureRef.current) return;
    const payload: EditorDraftPayload = {
      key: draftKey,
      fileName: file.name,
      fileSize: file.size,
      pageCount: numPagesRef.current,
      savedAt: Date.now(),
      objects: objectsRef.current,
    };
    await saveEditorDraft(draftKey, payload);
    lastSavedSignatureRef.current = sig;
    const ts = new Date(payload.savedAt).toLocaleTimeString(locale === "vi" ? "vi-VN" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setAutosaveStatus(
      locale === "vi" ? `Đã tự lưu nháp lúc ${ts}` : `Draft autosaved at ${ts}`
    );
  }, [draftKey, file.name, file.size, locale]);

  // Check for crash-recovery draft on mount / file change
  useEffect(() => {
    let cancelled = false;
    lastSavedSignatureRef.current = "";
    historyRef.current.replaceAll([], true);
    syncFromHistory();
    setSelectedId(null);
    setPendingDraft(null);
    void loadEditorDraft(draftKey).then((draft) => {
      if (!cancelled && draft && draft.objects.length > 0) {
        setPendingDraft(draft);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [draftKey, syncFromHistory]);

  // Autosave every 10 seconds + flush on pagehide / visibilitychange
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (objectsRef.current.length > 0) {
        void persistDraftNow();
      }
    }, AUTOSAVE_INTERVAL_MS);
    const onFlush = () => {
      if (objectsRef.current.length > 0) {
        void persistDraftNow();
      }
    };
    window.addEventListener("pagehide", onFlush);
    document.addEventListener("visibilitychange", onFlush);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pagehide", onFlush);
      document.removeEventListener("visibilitychange", onFlush);
    };
  }, [persistDraftNow]);

  // Open PDF lazily via pdfjs-dist (ADR-002) — never renders all 100 pages eagerly!
  useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void>; promise: Promise<PDFDocumentProxy> } | null =
      null;
    setPdfReady(false);
    setPdfError(null);
    setCurrentPage(1);

    void (async () => {
      const t0 = performance.now();
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const origin = window.location.origin;
        pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdfjs/pdf.worker.min.mjs`;

        const ab = await file.arrayBuffer();
        const data = new Uint8Array(ab);
        if (cancelled) return;

        loadingTask = pdfjs.getDocument({
          data,
          useSystemFonts: false,
          disableFontFace: true,
          verbosity: 0,
          standardFontDataUrl: `${origin}/pdfjs/standard_fonts/`,
        }) as unknown as typeof loadingTask;

        const doc = await loadingTask!.promise;
        if (cancelled) {
          await loadingTask!.destroy();
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setOpenDurationMs(Math.round(performance.now() - t0));
        setPdfReady(true);
      } catch (err) {
        if (!cancelled) {
          setPdfError(err instanceof Error ? err.message : String(err));
        }
      }
    })();

    return () => {
      cancelled = true;
      pdfDocRef.current = null;
      if (loadingTask) {
        void loadingTask.destroy().catch(() => {});
      }
    };
  }, [file]);

  // Render ONLY the active page onto the background canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = bgCanvasRef.current;
    if (!pdfReady || !doc || !canvas) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    void (async () => {
      try {
        const page = await doc.getPage(Math.min(Math.max(1, currentPage), doc.numPages));
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        setPageSize({ width: baseViewport.width, height: baseViewport.height });

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom * dpr });
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        canvas.style.width = `${Math.round(baseViewport.width * zoom)}px`;
        canvas.style.height = `${Math.round(baseViewport.height * zoom)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        }) as unknown as typeof renderTask;
        await renderTask!.promise;
        page.cleanup();
      } catch {
        // cancelled render
      }
    })();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore
      }
    };
  }, [currentPage, pdfReady, zoom]);

  const addObjectOnCurrentPage = useCallback(
    (obj: EditorObject) => {
      historyRef.current.addObject(obj);
      syncFromHistory();
      setSelectedId(obj.id);
    },
    [syncFromHistory]
  );

  const handlePlaceToolObject = useCallback(
    (ptX: number, ptY: number) => {
      const id = makeObjId();
      if (toolMode === "text") {
        addObjectOnCurrentPage({
          id,
          type: "text",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 240,
          height: fontSize * 1.6,
          rotation: 0,
          opacity: 1,
          text: newTextInput || "Văn bản mới",
          fontFamily,
          fontSize,
          bold: false,
          color: activeColor,
        });
        setToolMode("select");
      } else if (toolMode === "rect") {
        addObjectOnCurrentPage({
          id,
          type: "rect",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 120,
          height: 70,
          rotation: 0,
          opacity: 1,
          strokeColor: activeColor === "#1C1917" ? "#D97757" : activeColor,
          strokeWidth,
        });
        setToolMode("select");
      } else if (toolMode === "circle") {
        addObjectOnCurrentPage({
          id,
          type: "circle",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 90,
          height: 90,
          rotation: 0,
          opacity: 1,
          strokeColor: activeColor === "#1C1917" ? "#D97757" : activeColor,
          strokeWidth,
        });
        setToolMode("select");
      } else if (toolMode === "line") {
        addObjectOnCurrentPage({
          id,
          type: "line",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 130,
          height: 0,
          rotation: 0,
          opacity: 1,
          strokeColor: activeColor,
          strokeWidth,
        });
        setToolMode("select");
      } else if (toolMode === "arrow") {
        addObjectOnCurrentPage({
          id,
          type: "arrow",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 130,
          height: 0,
          rotation: 0,
          opacity: 1,
          strokeColor: "#D97757",
          strokeWidth: Math.max(2, strokeWidth),
          headSize: 10,
        });
        setToolMode("select");
      } else if (toolMode === "highlight") {
        addObjectOnCurrentPage({
          id,
          type: "highlight",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 170,
          height: 20,
          rotation: 0,
          opacity: 0.35,
          color: "#FACC15",
        });
        setToolMode("select");
      } else if (toolMode === "underline") {
        addObjectOnCurrentPage({
          id,
          type: "underline",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 160,
          height: 16,
          rotation: 0,
          opacity: 1,
          color: "#D97757",
          strokeWidth: 1.5,
        });
        setToolMode("select");
      } else if (toolMode === "strikeout") {
        addObjectOnCurrentPage({
          id,
          type: "strikeout",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 160,
          height: 16,
          rotation: 0,
          opacity: 1,
          color: "#DC2626",
          strokeWidth: 1.5,
        });
        setToolMode("select");
      } else if (toolMode === "note") {
        addObjectOnCurrentPage({
          id,
          type: "note",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 120,
          height: 44,
          rotation: 0,
          opacity: 0.95,
          text: newTextInput || "Ghi chú kiểm duyệt",
          color: "#FEF08A",
          author: "FILEdit",
        });
        setToolMode("select");
      } else if (toolMode === "stamp") {
        const meta =
          stampPreset === "custom"
            ? { label: customStampLabel, color: activeColor === "#1C1917" ? "#15803D" : activeColor }
            : { label: STAMP_PRESET_LABELS[stampPreset].vi, color: STAMP_PRESET_LABELS[stampPreset].color };
        addObjectOnCurrentPage({
          id,
          type: "stamp",
          pageNumber: currentPage,
          zIndex: 0,
          x: ptX,
          y: ptY,
          width: 130,
          height: 40,
          rotation: -12,
          opacity: 0.9,
          preset: stampPreset,
          customLabel: meta.label,
          color: meta.color,
        });
        setToolMode("select");
      }
    },
    [
      activeColor,
      addObjectOnCurrentPage,
      currentPage,
      customStampLabel,
      fontFamily,
      fontSize,
      newTextInput,
      stampPreset,
      strokeWidth,
      toolMode,
    ]
  );

  const handleImageFile = useCallback(
    (imgFile: File | undefined) => {
      if (!imgFile) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : "";
        if (!dataUrl) return;
        addObjectOnCurrentPage({
          id: makeObjId(),
          type: "image",
          pageNumber: currentPage,
          zIndex: 0,
          x: 60,
          y: 120,
          width: 140,
          height: 100,
          rotation: 0,
          opacity: 1,
          dataUrl,
          alt: imgFile.name,
        });
        setToolMode("select");
      };
      reader.readAsDataURL(imgFile);
    },
    [addObjectOnCurrentPage, currentPage]
  );

  // Initialize Konva Stage once host container mounts
  useEffect(() => {
    const host = stageHostRef.current;
    if (!host) return;
    const stage = new Konva.Stage({
      container: host,
      width: Math.max(100, Math.round(pageSize.width * zoom)),
      height: Math.max(100, Math.round(pageSize.height * zoom)),
    });
    const objectLayer = new Konva.Layer();
    const guideLayer = new Konva.Layer({ listening: false });
    const transformer = new Konva.Transformer({
      rotateEnabled: true,
      enabledAnchors: [
        "top-left",
        "top-right",
        "bottom-left",
        "bottom-right",
        "middle-left",
        "middle-right",
        "top-center",
        "bottom-center",
      ],
      borderStroke: "#D97757",
      anchorStroke: "#D97757",
      anchorFill: "#FFFFFF",
      anchorSize: 8,
    });
    objectLayer.add(transformer);
    stage.add(objectLayer);
    stage.add(guideLayer);

    stageRef.current = stage;
    objectLayerRef.current = objectLayer;
    guideLayerRef.current = guideLayer;
    transformerRef.current = transformer;

    return () => {
      stage.destroy();
      stageRef.current = null;
      objectLayerRef.current = null;
      guideLayerRef.current = null;
      transformerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep stage dimensions & zoom synced
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.width(Math.max(1, Math.round(pageSize.width * zoom)));
    stage.height(Math.max(1, Math.round(pageSize.height * zoom)));
    stage.scale({ x: zoom, y: zoom });
    stage.batchDraw();
  }, [pageSize, zoom]);

  // Attach Stage pointer handlers for placement & freehand drawing
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const getPdfPt = () => {
      const pos = stage.getPointerPosition();
      if (!pos) return { x: 40, y: 40 };
      return { x: pos.x / zoom, y: pos.y / zoom };
    };

    const onMouseDown = (evt: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      const clickedEmpty = evt.target === stage;
      if (toolMode === "freehand") {
        const pt = getPdfPt();
        const layer = objectLayerRef.current;
        if (!layer) return;
        const previewLine = new Konva.Line({
          points: [pt.x, pt.y],
          stroke: activeColor,
          strokeWidth,
          lineCap: "round",
          lineJoin: "round",
        });
        layer.add(previewLine);
        drawingFreehandRef.current = { active: true, points: [pt], line: previewLine };
        return;
      }

      if (clickedEmpty) {
        setSelectedId(null);
        if (toolMode !== "select" && toolMode !== "image") {
          const pt = getPdfPt();
          handlePlaceToolObject(pt.x, pt.y);
        }
      }
    };

    const onMouseMove = () => {
      if (!drawingFreehandRef.current.active || !drawingFreehandRef.current.line) return;
      const pt = getPdfPt();
      drawingFreehandRef.current.points.push(pt);
      const flat = drawingFreehandRef.current.points.flatMap((p) => [p.x, p.y]);
      drawingFreehandRef.current.line.points(flat);
      objectLayerRef.current?.batchDraw();
    };

    const onMouseUp = () => {
      if (!drawingFreehandRef.current.active) return;
      const pts = drawingFreehandRef.current.points;
      drawingFreehandRef.current.line?.destroy();
      drawingFreehandRef.current = { active: false, points: [] };
      if (pts.length >= 2) {
        const minX = Math.min(...pts.map((p) => p.x));
        const minY = Math.min(...pts.map((p) => p.y));
        const maxX = Math.max(...pts.map((p) => p.x));
        const maxY = Math.max(...pts.map((p) => p.y));
        addObjectOnCurrentPage({
          id: makeObjId(),
          type: "freehand",
          pageNumber: currentPage,
          zIndex: 0,
          x: minX,
          y: minY,
          width: Math.max(1, maxX - minX),
          height: Math.max(1, maxY - minY),
          rotation: 0,
          opacity: 1,
          points: pts,
          strokeColor: activeColor,
          strokeWidth,
        });
      }
    };

    stage.on("mousedown touchstart", onMouseDown);
    stage.on("mousemove touchmove", onMouseMove);
    stage.on("mouseup touchend", onMouseUp);
    return () => {
      stage.off("mousedown touchstart", onMouseDown);
      stage.off("mousemove touchmove", onMouseMove);
      stage.off("mouseup touchend", onMouseUp);
    };
  }, [activeColor, addObjectOnCurrentPage, currentPage, handlePlaceToolObject, strokeWidth, toolMode, zoom]);

  // Render current page objects into Konva layer
  useEffect(() => {
    const layer = objectLayerRef.current;
    const transformer = transformerRef.current;
    if (!layer || !transformer) return;

    // Remove previous object nodes while keeping transformer
    for (const child of [...layer.getChildren()]) {
      if (child !== transformer) {
        child.destroy();
      }
    }

    const pageObjs = objects
      .filter((o) => o.pageNumber === currentPage)
      .sort((a, b) => a.zIndex - b.zIndex);

    let selectedNode: Konva.Node | null = null;

    for (const obj of pageObjs) {
      const w = Math.max(10, obj.width);
      const h = Math.max(10, obj.height);
      const cx = obj.x + w / 2;
      const cy = obj.y + h / 2;

      const group = new Konva.Group({
        id: obj.id,
        x: cx,
        y: cy,
        width: w,
        height: h,
        offsetX: w / 2,
        offsetY: h / 2,
        rotation: obj.rotation,
        opacity: obj.opacity,
        draggable: toolMode === "select",
      });

      if (obj.type === "text") {
        group.add(
          new Konva.Text({
            x: 0,
            y: 0,
            width: w,
            text: obj.text,
            fontSize: obj.fontSize,
            fontFamily: obj.fontFamily === "be-vietnam-pro" ? '"Be Vietnam Pro", sans-serif' : "sans-serif",
            fontStyle: obj.bold ? "bold" : "normal",
            fill: obj.color,
          })
        );
      } else if (obj.type === "rect") {
        group.add(
          new Konva.Rect({
            x: 0,
            y: 0,
            width: w,
            height: h,
            stroke: obj.strokeColor,
            strokeWidth: obj.strokeWidth,
            fill: obj.fillColor,
          })
        );
      } else if (obj.type === "circle") {
        group.add(
          new Konva.Ellipse({
            x: w / 2,
            y: h / 2,
            radiusX: w / 2,
            radiusY: h / 2,
            stroke: obj.strokeColor,
            strokeWidth: obj.strokeWidth,
            fill: obj.fillColor,
          })
        );
      } else if (obj.type === "line") {
        group.add(
          new Konva.Line({
            points: [0, 0, w, obj.height],
            stroke: obj.strokeColor,
            strokeWidth: obj.strokeWidth,
          })
        );
      } else if (obj.type === "arrow") {
        group.add(
          new Konva.Arrow({
            points: [0, h / 2, w, h / 2],
            stroke: obj.strokeColor,
            fill: obj.strokeColor,
            strokeWidth: obj.strokeWidth,
            pointerLength: obj.headSize,
            pointerWidth: obj.headSize * 0.8,
          })
        );
      } else if (obj.type === "freehand") {
        const flat = obj.points.flatMap((p) => [p.x - obj.x, p.y - obj.y]);
        group.add(
          new Konva.Line({
            points: flat,
            stroke: obj.strokeColor,
            strokeWidth: obj.strokeWidth,
            lineCap: "round",
            lineJoin: "round",
          })
        );
      } else if (obj.type === "highlight") {
        group.add(new Konva.Rect({ x: 0, y: 0, width: w, height: h, fill: obj.color }));
      } else if (obj.type === "underline") {
        group.add(
          new Konva.Line({
            points: [0, h, w, h],
            stroke: obj.color,
            strokeWidth: obj.strokeWidth,
          })
        );
      } else if (obj.type === "strikeout") {
        group.add(
          new Konva.Line({
            points: [0, h / 2, w, h / 2],
            stroke: obj.color,
            strokeWidth: obj.strokeWidth,
          })
        );
      } else if (obj.type === "note") {
        group.add(
          new Konva.Rect({
            x: 0,
            y: 0,
            width: w,
            height: h,
            fill: obj.color,
            stroke: "#A16207",
            strokeWidth: 1,
            cornerRadius: 4,
          })
        );
        group.add(
          new Konva.Text({
            x: 6,
            y: 6,
            width: Math.max(10, w - 12),
            text: obj.text,
            fontSize: 10,
            fontFamily: '"Be Vietnam Pro", sans-serif',
            fill: "#422006",
          })
        );
      } else if (obj.type === "stamp") {
        const label =
          obj.preset === "custom"
            ? obj.customLabel || "ĐÃ XEM"
            : STAMP_PRESET_LABELS[obj.preset].vi;
        group.add(
          new Konva.Rect({
            x: 0,
            y: 0,
            width: w,
            height: h,
            stroke: obj.color,
            strokeWidth: 2,
            cornerRadius: 3,
          })
        );
        group.add(
          new Konva.Text({
            x: 0,
            y: 0,
            width: w,
            height: h,
            text: label,
            fontSize: Math.min(18, h * 0.5),
            fontStyle: "bold",
            fontFamily: '"Be Vietnam Pro", sans-serif',
            fill: obj.color,
            align: "center",
            verticalAlign: "middle",
          })
        );
      } else if (obj.type === "image") {
        const cached = loadedImagesRef.current.get(obj.dataUrl);
        if (cached) {
          group.add(new Konva.Image({ image: cached, x: 0, y: 0, width: w, height: h }));
        } else {
          void loadHtmlImage(obj.dataUrl).then((img) => {
            loadedImagesRef.current.set(obj.dataUrl, img);
            group.add(new Konva.Image({ image: img, x: 0, y: 0, width: w, height: h }));
            layer.batchDraw();
          });
        }
      }

      group.on("click tap", (e) => {
        e.cancelBubble = true;
        setSelectedId(obj.id);
      });

      group.on("dragmove", () => {
        if (!snapEnabled) return;
        const others = pageObjs.filter((o) => o.id !== obj.id);
        const snap = computeSnapGuides(
          { x: group.x() - w / 2, y: group.y() - h / 2, width: w, height: h },
          others,
          pageSize.width,
          pageSize.height,
          6
        );
        group.x(snap.snappedX + w / 2);
        group.y(snap.snappedY + h / 2);
        setActiveGuides(snap.guides);
      });

      group.on("dragend", () => {
        setActiveGuides([]);
        historyRef.current.updateObject(obj.id, {
          x: Math.round((group.x() - w / 2) * 10) / 10,
          y: Math.round((group.y() - h / 2) * 10) / 10,
        });
        syncFromHistory();
      });

      group.on("transformend", () => {
        const scaleX = group.scaleX();
        const scaleY = group.scaleY();
        group.scaleX(1);
        group.scaleY(1);
        const nextW = Math.max(12, Math.round(w * scaleX));
        const nextH = Math.max(12, Math.round(h * scaleY));
        historyRef.current.updateObject(obj.id, {
          x: Math.round((group.x() - nextW / 2) * 10) / 10,
          y: Math.round((group.y() - nextH / 2) * 10) / 10,
          width: nextW,
          height: nextH,
          rotation: Math.round(group.rotation()),
        });
        syncFromHistory();
      });

      layer.add(group);
      if (obj.id === selectedId) {
        selectedNode = group;
      }
    }

    transformer.nodes(selectedNode ? [selectedNode] : []);
    transformer.moveToTop();
    layer.batchDraw();
  }, [currentPage, objects, pageSize.height, pageSize.width, selectedId, snapEnabled, syncFromHistory, toolMode]);

  // Draw snap guidelines
  useEffect(() => {
    const gl = guideLayerRef.current;
    if (!gl) return;
    gl.destroyChildren();
    for (const g of activeGuides) {
      gl.add(
        new Konva.Line({
          points:
            g.orientation === "vertical"
              ? [g.position, 0, g.position, pageSize.height]
              : [0, g.position, pageSize.width, g.position],
          stroke: "#D97757",
          strokeWidth: 1,
          dash: [4, 4],
        })
      );
    }
    gl.batchDraw();
  }, [activeGuides, pageSize.height, pageSize.width]);

  // Keyboard shortcuts: Undo/Redo, Delete, Copy/Paste across pages
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        historyRef.current.undo();
        syncFromHistory();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        historyRef.current.redo();
        syncFromHistory();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && selectedId) {
        const hit = objectsRef.current.find((o) => o.id === selectedId);
        if (hit) clipboardRef.current = [hit];
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v" && clipboardRef.current.length > 0) {
        e.preventDefault();
        const { pastedIds } = historyRef.current.pasteObjectsToPage(
          clipboardRef.current,
          currentPage,
          16,
          makeObjId
        );
        syncFromHistory();
        if (pastedIds[0]) setSelectedId(pastedIds[0]);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        historyRef.current.deleteObjects([selectedId]);
        syncFromHistory();
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentPage, selectedId, syncFromHistory]);

  const selectedObj = useMemo(
    () => objects.find((o) => o.id === selectedId) ?? null,
    [objects, selectedId]
  );

  const handleExport = () => {
    void persistDraftNow();
    onExportPdf({
      editorSpecJson: serializeEditorObjects(objects),
      fontFamily,
      quickText: "",
      quickPage: 1,
    });
  };

  const toolButtons: Array<{ mode: EditorToolMode; label: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }> = [
    { mode: "select", label: locale === "vi" ? "Chọn" : "Select", icon: MousePointer2 },
    { mode: "text", label: locale === "vi" ? "Chữ" : "Text", icon: Type },
    { mode: "image", label: locale === "vi" ? "Ảnh" : "Image", icon: ImagePlus },
    { mode: "rect", label: locale === "vi" ? "Chữ nhật" : "Rect", icon: Square },
    { mode: "circle", label: locale === "vi" ? "Tròn" : "Circle", icon: Circle },
    { mode: "line", label: locale === "vi" ? "Đường" : "Line", icon: Minus },
    { mode: "arrow", label: locale === "vi" ? "Mũi tên" : "Arrow", icon: ArrowUpRight },
    { mode: "freehand", label: locale === "vi" ? "Vẽ tay" : "Draw", icon: PenTool },
    { mode: "highlight", label: "Highlight", icon: Highlighter },
    { mode: "underline", label: locale === "vi" ? "Gạch chân" : "Underline", icon: Underline },
    { mode: "strikeout", label: locale === "vi" ? "Gạch ngang" : "Strike", icon: Strikethrough },
    { mode: "note", label: locale === "vi" ? "Ghi chú" : "Note", icon: StickyNote },
    { mode: "stamp", label: locale === "vi" ? "Con dấu" : "Stamp", icon: Stamp },
  ];

  return (
    <div
      data-testid="pdf-canvas-editor"
      className="fd-surface"
      style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
    >
      {/* Hidden image uploader */}
      <input
        ref={imgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        style={{ display: "none" }}
        onChange={(e) => {
          handleImageFile(e.target.files?.[0]);
          e.currentTarget.value = "";
        }}
      />

      {/* Crash-recovery Draft Banner */}
      {pendingDraft && (
        <div
          data-testid="editor-draft-recovery"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
            padding: "10px 14px",
            borderRadius: "var(--radius-sm)",
            background: "var(--accent-soft)",
            border: "1px solid var(--accent-ring)",
            fontSize: 13,
          }}
        >
          <span>
            {locale === "vi"
              ? `Tìm thấy bản nháp chưa xuất (${pendingDraft.objects.length} đối tượng). Khôi phục lại?`
              : `Found an unsaved draft (${pendingDraft.objects.length} object(s)). Restore it?`}
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              data-testid="editor-restore-draft"
              onClick={() => {
                historyRef.current.replaceAll(pendingDraft.objects, true);
                syncFromHistory();
                setPendingDraft(null);
              }}
              style={{
                padding: "6px 12px",
                borderRadius: "var(--radius-pill)",
                border: "none",
                background: "var(--accent)",
                color: "var(--text-on-accent)",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {locale === "vi" ? "Khôi phục bản nháp" : "Restore draft"}
            </button>
            <button
              type="button"
              onClick={() => {
                lastSavedSignatureRef.current = "";
                void deleteEditorDraft(draftKey);
                setPendingDraft(null);
              }}
              style={{
                padding: "6px 10px",
                borderRadius: "var(--radius-pill)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-secondary)",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              {locale === "vi" ? "Bỏ nháp" : "Discard"}
            </button>
          </div>
        </div>
      )}

      {/* Primary Toolbar */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        {toolButtons.map(({ mode, label, icon: Icon }) => {
          const active = toolMode === mode;
          return (
            <button
              key={mode}
              type="button"
              data-testid={`editor-tool-${mode}`}
              onClick={() => {
                if (mode === "image") {
                  imgInputRef.current?.click();
                  return;
                }
                setToolMode(mode);
              }}
              className="fd-focus-ring"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 9px",
                borderRadius: "var(--radius-sm)",
                border: `1px solid ${active ? "var(--accent)" : "var(--border-subtle)"}`,
                background: active ? "var(--accent-soft)" : "var(--bg-surface)",
                color: active ? "var(--accent)" : "var(--text-primary)",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Icon size={14} strokeWidth={1.75} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Action & Properties Bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 10px",
          borderRadius: "var(--radius-sm)",
          background: "var(--bg-inset)",
          border: "1px solid var(--border-subtle)",
          fontSize: 12,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <input
            type="text"
            value={newTextInput}
            onChange={(e) => setNewTextInput(e.target.value)}
            placeholder={locale === "vi" ? "Nội dung chữ / ghi chú" : "Text / note"}
            data-testid="editor-text-input"
            style={{
              width: 210,
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: 12,
            }}
          />

          <select
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value as "be-vietnam-pro" | "noto-sans")}
            style={{
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: 12,
            }}
          >
            <option value="be-vietnam-pro">Be Vietnam Pro</option>
            <option value="noto-sans">Noto Sans</option>
          </select>

          <input
            type="number"
            min={8}
            max={96}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value) || 14)}
            title="Font size"
            style={{
              width: 54,
              padding: "5px 6px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: 12,
            }}
          />

          <input
            type="color"
            value={activeColor}
            onChange={(e) => setActiveColor(e.target.value)}
            title={locale === "vi" ? "Màu sắc" : "Color"}
            style={{ width: 28, height: 26, border: "none", padding: 0, cursor: "pointer" }}
          />

          <input
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Math.max(0.5, Number(e.target.value) || 2))}
            title={locale === "vi" ? "Độ dày nét" : "Stroke width"}
            style={{
              width: 52,
              padding: "5px 6px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: 12,
            }}
          />

          <select
            value={stampPreset}
            onChange={(e) => setStampPreset(e.target.value as StampPreset)}
            data-testid="editor-stamp-preset"
            style={{
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: 12,
            }}
          >
            <option value="approved">{STAMP_PRESET_LABELS.approved.vi}</option>
            <option value="draft">{STAMP_PRESET_LABELS.draft.vi}</option>
            <option value="confidential">{STAMP_PRESET_LABELS.confidential.vi}</option>
            <option value="custom">{locale === "vi" ? "Tùy chỉnh" : "Custom"}</option>
          </select>

          {stampPreset === "custom" && (
            <input
              type="text"
              value={customStampLabel}
              onChange={(e) => setCustomStampLabel(e.target.value)}
              style={{
                width: 96,
                padding: "5px 6px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                fontSize: 12,
              }}
            />
          )}

          <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <input
              type="checkbox"
              checked={snapEnabled}
              onChange={(e) => setSnapEnabled(e.target.checked)}
              style={{ accentColor: "var(--accent)" }}
            />
            <span>Snap</span>
          </label>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <button
            type="button"
            disabled={undoCount === 0}
            data-testid="editor-undo-button"
            onClick={() => {
              historyRef.current.undo();
              syncFromHistory();
            }}
            title="Undo (Ctrl+Z)"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              cursor: undoCount === 0 ? "not-allowed" : "pointer",
              opacity: undoCount === 0 ? 0.45 : 1,
            }}
          >
            <Undo2 size={14} strokeWidth={1.75} />
            <span>{undoCount}</span>
          </button>

          <button
            type="button"
            disabled={redoCount === 0}
            data-testid="editor-redo-button"
            onClick={() => {
              historyRef.current.redo();
              syncFromHistory();
            }}
            title="Redo (Ctrl+Y)"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              cursor: redoCount === 0 ? "not-allowed" : "pointer",
              opacity: redoCount === 0 ? 0.45 : 1,
            }}
          >
            <Redo2 size={14} strokeWidth={1.75} />
            <span>{redoCount}</span>
          </button>

          <button
            type="button"
            data-testid="editor-save-draft-button"
            onClick={() => void persistDraftNow(true)}
            title={locale === "vi" ? "Lưu nháp ngay" : "Save draft now"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              cursor: "pointer",
            }}
          >
            <Save size={14} strokeWidth={1.75} />
            <span>{locale === "vi" ? "Lưu nháp" : "Save draft"}</span>
          </button>

          <button
            type="button"
            disabled={running}
            data-testid="editor-export-pdf"
            onClick={handleExport}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 14px",
              borderRadius: "var(--radius-pill)",
              border: "none",
              background: "var(--accent)",
              color: "var(--text-on-accent)",
              fontWeight: 700,
              cursor: running ? "wait" : "pointer",
            }}
          >
            <Download size={14} strokeWidth={1.75} />
            <span>{locale === "vi" ? "Xuất PDF" : "Export PDF"}</span>
          </button>
        </div>
      </div>

      {/* Selected Object Inspector (rotation, z-index, copy/paste, delete) */}
      {selectedObj && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
            padding: "6px 10px",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-surface)",
            border: "1px solid var(--accent-ring)",
            fontSize: 12,
          }}
        >
          <span className="fd-font-mono" style={{ fontWeight: 600, color: "var(--accent)" }}>
            {selectedObj.type} • z={selectedObj.zIndex}
          </span>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span>{locale === "vi" ? "Xoay (°):" : "Rotate (°):"}</span>
            <input
              type="number"
              value={Math.round(selectedObj.rotation)}
              data-testid="editor-rotate-input"
              onChange={(e) => {
                historyRef.current.updateObject(selectedObj.id, {
                  rotation: Number(e.target.value) || 0,
                });
                syncFromHistory();
              }}
              style={{
                width: 60,
                padding: "3px 6px",
                borderRadius: 4,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-inset)",
                color: "var(--text-primary)",
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              historyRef.current.reorderObject(selectedObj.id, "forward");
              syncFromHistory();
            }}
            title="Bring forward"
            style={{ display: "inline-flex", padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-inset)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <ArrowUp size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => {
              historyRef.current.reorderObject(selectedObj.id, "backward");
              syncFromHistory();
            }}
            title="Send backward"
            style={{ display: "inline-flex", padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-inset)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <ArrowDown size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => {
              clipboardRef.current = [selectedObj];
            }}
            title="Copy (Ctrl+C)"
            style={{ display: "inline-flex", padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-inset)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <Copy size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            disabled={clipboardRef.current.length === 0}
            onClick={() => {
              const { pastedIds } = historyRef.current.pasteObjectsToPage(
                clipboardRef.current,
                currentPage,
                16,
                makeObjId
              );
              syncFromHistory();
              if (pastedIds[0]) setSelectedId(pastedIds[0]);
            }}
            title="Paste to current page (Ctrl+V)"
            style={{ display: "inline-flex", padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-inset)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <ClipboardPaste size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => {
              historyRef.current.deleteObjects([selectedObj.id]);
              syncFromHistory();
              setSelectedId(null);
            }}
            title="Delete"
            style={{ display: "inline-flex", padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-inset)", color: "var(--danger)", cursor: "pointer" }}
          >
            <Trash2 size={13} strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Navigation, Zoom & Status Strip */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 12,
          color: "var(--text-secondary)",
        }}
      >
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            style={{ padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <ChevronLeft size={14} strokeWidth={1.75} />
          </button>
          <span className="fd-font-mono" data-testid="editor-page-indicator">
            {currentPage} / {numPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= numPages}
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            style={{ padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <ChevronRight size={14} strokeWidth={1.75} />
          </button>
          {openDurationMs !== null && (
            <span className="fd-font-mono" data-testid="editor-open-ms" style={{ fontSize: 11, color: "var(--text-muted)" }}>
              • {openDurationMs} ms
            </span>
          )}
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            style={{ padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <ZoomOut size={14} strokeWidth={1.75} />
          </button>
          <span className="fd-font-mono">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
            style={{ padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <ZoomIn size={14} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset zoom"
            style={{ padding: 4, border: "1px solid var(--border-subtle)", borderRadius: 4, background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer" }}
          >
            <RotateCcw size={13} strokeWidth={1.75} />
          </button>
        </div>

        <span data-testid="editor-autosave-status" style={{ fontSize: 11 }}>
          {autosaveStatus ||
            (locale === "vi"
              ? `Tự lưu nháp mỗi 10s • ${objects.length} đối tượng`
              : `Autosave every 10s • ${objects.length} object(s)`)}
        </span>
      </div>

      {/* Layered PDF Background Canvas + 60fps Konva Interactive Stage */}
      {pdfError ? (
        <div role="alert" style={{ padding: 16, color: "var(--danger)", fontSize: 13 }}>
          {pdfError}
        </div>
      ) : (
        <div
          style={{
            overflow: "auto",
            maxHeight: 680,
            display: "flex",
            justifyContent: "center",
            padding: 16,
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-inset)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div
            style={{
              position: "relative",
              width: Math.round(pageSize.width * zoom),
              height: Math.round(pageSize.height * zoom),
              boxShadow: "var(--shadow-md)",
              background: "#FFFFFF",
              flexShrink: 0,
            }}
          >
            <canvas
              ref={bgCanvasRef}
              style={{
                display: "block",
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
              }}
            />
            <div
              ref={stageHostRef}
              data-testid="editor-konva-stage"
              style={{
                position: "absolute",
                inset: 0,
                cursor: toolMode === "select" ? "default" : "crosshair",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
