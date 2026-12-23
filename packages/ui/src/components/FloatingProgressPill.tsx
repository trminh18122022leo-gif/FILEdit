import React from "react";
import { Loader2, X } from "lucide-react";
import { useI18n } from "@filedit/i18n";

export interface FloatingProgressPillProps {
  visible: boolean;
  percent: number;
  message?: string;
  onCancel: () => void;
}

/**
 * Dynamic Island–style Floating Progress Pill with live AbortSignal cancellation.
 */
export function FloatingProgressPill({
  visible,
  percent,
  message,
  onCancel,
}: FloatingProgressPillProps) {
  const { t } = useI18n();
  if (!visible) return null;

  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="floating-progress-pill"
      className="fd-glass"
      style={{
        position: "fixed",
        bottom: 52,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 14px 10px 16px",
        borderRadius: "var(--radius-pill)",
        boxShadow: "var(--shadow-lg)",
        minWidth: 280,
        maxWidth: "min(460px, 92vw)",
      }}
    >
      <Loader2
        size={16}
        strokeWidth={1.75}
        color="var(--accent)"
        style={{
          animation: "fd-spin 0.9s linear infinite",
          flexShrink: 0,
        }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 12,
            fontWeight: 600,
            gap: 8,
          }}
        >
          <span
            style={{
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {message || t.processing}
          </span>
          <span className="fd-font-mono" style={{ color: "var(--accent)" }}>
            {clamped}%
          </span>
        </div>
        <div
          style={{
            marginTop: 5,
            height: 4,
            borderRadius: 4,
            background: "var(--bg-inset)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${clamped}%`,
              height: "100%",
              background: "var(--accent)",
              transition: "width 180ms var(--ease-apple)",
            }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onCancel}
        data-testid="cancel-job-button"
        className="fd-focus-ring"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          padding: "5px 10px",
          borderRadius: "var(--radius-pill)",
          border: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
          color: "var(--text-primary)",
          fontSize: 12,
          fontWeight: 600,
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        <X size={13} strokeWidth={1.75} />
        <span>{t.cancelJob}</span>
      </button>

      <style>{`@keyframes fd-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
