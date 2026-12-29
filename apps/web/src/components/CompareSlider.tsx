import React, { useCallback, useRef, useState } from "react";
import { Columns2, Layers } from "lucide-react";

export interface CompareSliderProps {
  beforeUrl: string;
  afterUrl: string;
  diffUrl?: string;
  beforeLabel?: string;
  afterLabel?: string;
  statsText?: string;
}

export default function CompareSlider({
  beforeUrl,
  afterUrl,
  diffUrl,
  beforeLabel = "Trước (A)",
  afterLabel = "Sau (B)",
  statsText,
}: CompareSliderProps) {
  const [percent, setPercent] = useState(50);
  const [showDiff, setShowDiff] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setPercent(next);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div
      className="fd-surface"
      data-testid="compare-slider"
      style={{
        padding: 16,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 13 }}>
          <Columns2 size={16} strokeWidth={1.75} style={{ color: "var(--accent)" }} />
          <span>So sánh Trước / Sau</span>
          {statsText && (
            <span style={{ fontWeight: 400, color: "var(--text-secondary)", fontSize: 12 }}>{statsText}</span>
          )}
        </div>
        {diffUrl && (
          <button
            type="button"
            className="fd-btn"
            onClick={() => setShowDiff((v) => !v)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "5px 10px",
              fontSize: 12,
              background: showDiff ? "var(--accent-soft)" : "var(--bg-inset)",
              color: showDiff ? "var(--accent)" : "var(--text-primary)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <Layers size={14} strokeWidth={1.75} />
            {showDiff ? "Ẩn lớp Diff pixel" : "Hiện lớp Diff pixel"}
          </button>
        )}
      </div>

      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          position: "relative",
          width: "100%",
          maxHeight: 520,
          overflow: "hidden",
          borderRadius: "var(--radius-sm)",
          border: "1px solid var(--border-subtle)",
          background: "var(--bg-inset)",
          userSelect: "none",
          touchAction: "none",
          cursor: "ew-resize",
          display: "grid",
          placeItems: "center",
        }}
      >
        {/* Base (After / B) */}
        <img
          src={showDiff && diffUrl ? diffUrl : afterUrl}
          alt={showDiff ? "Pixel Diff" : afterLabel}
          draggable={false}
          style={{
            display: "block",
            width: "100%",
            height: "auto",
            maxHeight: 520,
            objectFit: "contain",
            pointerEvents: "none",
          }}
        />

        {/* Overlay (Before / A) clipped smoothly */}
        <img
          src={beforeUrl}
          alt={beforeLabel}
          draggable={false}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            pointerEvents: "none",
            clipPath: `inset(0 ${100 - percent}% 0 0)`,
            willChange: "clip-path",
          }}
        />

        {/* Handle line (GPU transform) */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${percent}%`,
            width: 2,
            background: "var(--accent)",
            transform: "translate3d(-1px, 0, 0)",
            boxShadow: "0 0 0 1px rgba(255,255,255,0.5)",
            pointerEvents: "none",
            willChange: "left, transform",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: 28,
              height: 28,
              borderRadius: 999,
              background: "var(--accent)",
              color: "#fff",
              display: "grid",
              placeItems: "center",
              fontSize: 11,
              fontWeight: 700,
              boxShadow: "var(--shadow-md)",
            }}
          >
            ↔
          </div>
        </div>

        {/* Labels */}
        <span
          style={{
            position: "absolute",
            top: 10,
            left: 10,
            padding: "3px 8px",
            borderRadius: "var(--radius-sm)",
            background: "rgba(20,19,18,0.72)",
            color: "#FAF9F6",
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {beforeLabel}
        </span>
        <span
          style={{
            position: "absolute",
            top: 10,
            right: 10,
            padding: "3px 8px",
            borderRadius: "var(--radius-sm)",
            background: "rgba(20,19,18,0.72)",
            color: "#FAF9F6",
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {showDiff ? "Diff Pixel" : afterLabel}
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={percent}
        aria-label="Thanh trượt so sánh trước và sau"
        onChange={(e) => setPercent(Number(e.target.value))}
        style={{ width: "100%", accentColor: "var(--accent)" }}
      />
    </div>
  );
}
