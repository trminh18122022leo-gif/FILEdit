import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Columns2,
  Maximize2,
  Minimize2,
  Rows3,
  Smartphone,
  X,
} from "lucide-react";

type ReaderMode = "continuous" | "horizontal" | "presentation" | "liquid";

interface LiquidPage {
  pageNumber: number;
  heading: string;
  paragraphs: string[];
}

export interface PdfReaderModalProps {
  open: boolean;
  file: File;
  onClose: () => void;
}

export default function PdfReaderModal({ open, file, onClose }: PdfReaderModalProps) {
  const [mode, setMode] = useState<ReaderMode>("continuous");
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.2);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageImages, setPageImages] = useState<Array<{ pageNumber: number; dataUrl: string }>>([]);
  const [liquidPages, setLiquidPages] = useState<LiquidPage[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPageImages([]);
    setLiquidPages([]);
    setCurrentPage(1);

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const origin = window.location.origin;
        pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdfjs/pdf.worker.min.mjs`;
        const ab = await file.arrayBuffer();
        const task = pdfjs.getDocument({
          data: new Uint8Array(ab),
          useSystemFonts: false,
          disableFontFace: true,
          verbosity: 0,
          standardFontDataUrl: `${origin}/pdfjs/standard_fonts/`,
        }) as unknown as {
          destroy: () => Promise<void>;
          promise: Promise<{
            numPages: number;
            getPage: (n: number) => Promise<{
              getViewport: (o: { scale: number }) => { width: number; height: number };
              render: (o: {
                canvas: HTMLCanvasElement;
                canvasContext: CanvasRenderingContext2D;
                viewport: { width: number; height: number };
              }) => { promise: Promise<void> };
              getTextContent: () => Promise<{ items: unknown[] }>;
            }>;
          }>;
        };
        const doc = await task.promise;
        if (cancelled) {
          await task.destroy();
          return;
        }
        setPageCount(doc.numPages);

        const maxRender = Math.min(doc.numPages, 24);
        const imgs: Array<{ pageNumber: number; dataUrl: string }> = [];
        const lq: LiquidPage[] = [];

        for (let p = 1; p <= maxRender; p++) {
          if (cancelled) break;
          const page = await doc.getPage(p);
          const vp = page.getViewport({ scale: 1.25 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.floor(vp.width));
          canvas.height = Math.max(1, Math.floor(vp.height));
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
            imgs.push({ pageNumber: p, dataUrl: canvas.toDataURL("image/png") });
          }

          const tc = await page.getTextContent();
          const lineMap = new Map<number, string[]>();
          for (const raw of tc.items) {
            const it = raw as { str?: string; transform?: number[] };
            if (!it.str?.trim()) continue;
            const yKey = Math.round((it.transform?.[5] ?? 0) / 8) * 8;
            const arr = lineMap.get(yKey) ?? [];
            arr.push(it.str);
            lineMap.set(yKey, arr);
          }
          const lines = Array.from(lineMap.entries())
            .sort((a, b) => b[0] - a[0])
            .map(([, parts]) => parts.join(" ").replace(/\s+/g, " ").trim())
            .filter(Boolean);

          lq.push({
            pageNumber: p,
            heading: lines[0] ?? `Trang ${p}`,
            paragraphs: lines.length > 1 ? lines.slice(1) : lines,
          });
        }

        await task.destroy();
        if (!cancelled) {
          setPageImages(imgs);
          setLiquidPages(lq);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không đọc được tệp PDF.");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, file]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be restricted in headless mode
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" || e.key === " ") {
        if (mode === "presentation" || mode === "horizontal") {
          e.preventDefault();
          setCurrentPage((p) => Math.min(pageImages.length || 1, p + 1));
        }
      }
      if (e.key === "ArrowLeft") {
        if (mode === "presentation" || mode === "horizontal") {
          e.preventDefault();
          setCurrentPage((p) => Math.max(1, p - 1));
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, mode, pageImages.length, onClose]);

  if (!open) return null;

  const activeImg = pageImages.find((i) => i.pageNumber === currentPage) ?? pageImages[0];

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Trình đọc PDF nâng cao"
      data-testid="pdf-reader-modal"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 120,
        background: mode === "presentation" ? "#141312" : "var(--bg-canvas)",
        color: mode === "presentation" ? "#FAF9F6" : "var(--text-primary)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 16px",
          borderBottom: mode === "presentation" ? "1px solid #2e2b29" : "1px solid var(--border-subtle)",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}>
          <BookOpen size={16} strokeWidth={1.75} style={{ color: "var(--accent)" }} />
          <span>{file.name}</span>
          {pageCount > 0 && (
            <span style={{ fontWeight: 400, opacity: 0.7 }}>
              ({currentPage}/{pageCount})
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {(
            [
              { id: "continuous", label: "Cuộn dọc", icon: Rows3 },
              { id: "horizontal", label: "Cuộn ngang", icon: Columns2 },
              { id: "liquid", label: "Liquid Mode", icon: Smartphone },
              { id: "presentation", label: "Trình chiếu", icon: Maximize2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`reader-mode-${id}`}
              onClick={() => setMode(id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "5px 10px",
                fontSize: 12,
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: mode === id ? "var(--accent)" : "var(--bg-inset)",
                color: mode === id ? "#fff" : "var(--text-primary)",
                cursor: "pointer",
              }}
            >
              <Icon size={13} strokeWidth={1.75} />
              {label}
            </button>
          ))}

          {mode !== "liquid" && (
            <select
              aria-label="Mức phóng to"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{
                padding: "4px 8px",
                fontSize: 12,
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-inset)",
                color: "var(--text-primary)",
              }}
            >
              <option value={0.8}>80%</option>
              <option value={1}>100%</option>
              <option value={1.2}>120%</option>
              <option value={1.5}>150%</option>
            </select>
          )}

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
            style={{
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-inset)",
              color: "var(--text-primary)",
              cursor: "pointer",
            }}
          >
            {isFullscreen ? <Minimize2 size={14} strokeWidth={1.75} /> : <Maximize2 size={14} strokeWidth={1.75} />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình đọc"
            data-testid="reader-close-btn"
            style={{
              padding: "5px 8px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-inset)",
              color: "var(--text-primary)",
              cursor: "pointer",
            }}
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
        {loading && <div style={{ textAlign: "center", padding: 48, fontSize: 13 }}>Đang nạp tài liệu…</div>}
        {error && <div style={{ textAlign: "center", padding: 48, color: "#c2410c", fontSize: 13 }}>{error}</div>}

        {!loading && !error && mode === "continuous" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            {pageImages.map((img) => (
              <img
                key={img.pageNumber}
                src={img.dataUrl}
                alt={`Trang ${img.pageNumber}`}
                style={{
                  width: `${Math.min(100, zoom * 68)}%`,
                  maxWidth: 960,
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--shadow-md)",
                  background: "#fff",
                }}
              />
            ))}
          </div>
        )}

        {!loading && !error && mode === "horizontal" && (
          <div style={{ display: "flex", gap: 20, overflowX: "auto", paddingBottom: 16, alignItems: "flex-start" }}>
            {pageImages.map((img) => (
              <img
                key={img.pageNumber}
                src={img.dataUrl}
                alt={`Trang ${img.pageNumber}`}
                style={{
                  height: `${Math.round(zoom * 560)}px`,
                  maxHeight: "78vh",
                  flexShrink: 0,
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--shadow-md)",
                  background: "#fff",
                }}
              />
            ))}
          </div>
        )}

        {!loading && !error && mode === "presentation" && activeImg && (
          <div
            style={{
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
            }}
          >
            <img
              src={activeImg.dataUrl}
              alt={`Slide ${activeImg.pageNumber}`}
              style={{ maxWidth: "92vw", maxHeight: "76vh", objectFit: "contain", borderRadius: 6, background: "#fff" }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #3f3b38", background: "#232120", color: "#FAF9F6", cursor: "pointer" }}
              >
                <ArrowLeft size={15} strokeWidth={1.75} />
              </button>
              <span style={{ fontSize: 13 }}>
                Trang {activeImg.pageNumber} / {pageImages.length}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(pageImages.length, p + 1))}
                style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #3f3b38", background: "#232120", color: "#FAF9F6", cursor: "pointer" }}
              >
                <ArrowRight size={15} strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}

        {!loading && !error && mode === "liquid" && (
          <div
            data-testid="liquid-mode-content"
            style={{
              maxWidth: 720,
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: 20,
              lineHeight: 1.7,
              fontSize: 16,
            }}
          >
            <nav
              aria-label="Mục lục tự động Liquid Mode"
              className="fd-surface"
              style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6 }}
            >
              <strong style={{ fontSize: 13, color: "var(--accent)" }}>Mục lục (Liquid Mode)</strong>
              {liquidPages.map((pg) => (
                <a
                  key={pg.pageNumber}
                  href={`#liquid-page-${pg.pageNumber}`}
                  style={{ fontSize: 13, color: "var(--text-secondary)", textDecoration: "none" }}
                >
                  Trang {pg.pageNumber}: {pg.heading.slice(0, 80)}
                </a>
              ))}
            </nav>

            {liquidPages.map((pg) => (
              <article key={pg.pageNumber} id={`liquid-page-${pg.pageNumber}`} className="fd-surface" style={{ padding: 20 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "var(--accent)", marginBottom: 6 }}>
                  TRANG {pg.pageNumber}
                </div>
                <h2 style={{ fontSize: 18, margin: "0 0 10px" }}>{pg.heading}</h2>
                {pg.paragraphs.map((para, idx) => (
                  <p key={idx} style={{ margin: "0 0 10px", color: "var(--text-primary)" }}>
                    {para}
                  </p>
                ))}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
