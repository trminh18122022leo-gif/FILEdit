import React from "react";
import { Clock, Trash2, X } from "lucide-react";
import type { TaskHistoryEntry } from "@filedit/core";
import { useI18n } from "@filedit/i18n";

export interface HistoryDrawerProps {
  open: boolean;
  entries: TaskHistoryEntry[];
  onClose: () => void;
  onClearAll: () => void;
  onOpenTool: (toolId: string) => void;
}

export function HistoryDrawer({
  open,
  entries,
  onClose,
  onClearAll,
  onOpenTool,
}: HistoryDrawerProps) {
  const { locale, t } = useI18n();
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label={t.historyTitle}
      data-testid="history-drawer"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "rgba(20, 19, 18, 0.35)",
        display: "flex",
        justifyContent: "flex-end",
      }}
      onClick={onClose}
    >
      <div
        className="fd-surface"
        style={{
          width: "min(420px, 92vw)",
          height: "100%",
          borderRadius: 0,
          borderTop: "none",
          borderRight: "none",
          borderBottom: "none",
          display: "flex",
          flexDirection: "column",
          boxShadow: "var(--shadow-lg)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: "16px 18px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Clock size={16} strokeWidth={1.75} color="var(--accent)" />
            <h2 className="fd-font-display" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
              {t.historyTitle}
            </h2>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {entries.length > 0 && (
              <button
                type="button"
                data-testid="clear-history-button"
                onClick={onClearAll}
                className="fd-focus-ring"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "5px 10px",
                  borderRadius: "var(--radius-pill)",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--danger-bg)",
                  color: "var(--danger)",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <Trash2 size={13} strokeWidth={1.75} />
                <span>{t.historyClear}</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="fd-focus-ring"
              style={{
                border: "none",
                background: "transparent",
                color: "var(--text-secondary)",
                cursor: "pointer",
                padding: 4,
              }}
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 12px" }}>
            {locale === "vi"
              ? "Chỉ lưu siêu dữ liệu tác vụ trên máy (không lưu tên hay nội dung tệp)."
              : "Stores metadata only on this device (never filenames or document contents)."}
          </p>

          {entries.length === 0 ? (
            <div
              data-testid="history-empty-state"
              style={{
                padding: "36px 16px",
                textAlign: "center",
                border: "1px dashed var(--border-strong)",
                borderRadius: "var(--radius-sm)",
                color: "var(--text-muted)",
                fontSize: 13,
              }}
            >
              {t.historyEmpty}
            </div>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border-subtle)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenTool(entry.toolId);
                        onClose();
                      }}
                      style={{
                        border: "none",
                        background: "transparent",
                        padding: 0,
                        color: "var(--accent)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {entry.toolId}
                    </button>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 3 }}>
                      {entry.inputCount} → {entry.outputCount} file •{" "}
                      {(entry.totalOutputBytes / 1024).toFixed(1)} KB • {entry.durationMs} ms
                    </div>
                  </div>
                  <span className="fd-font-mono" style={{ fontSize: 10, color: "var(--text-muted)" }}>
                    {new Date(entry.timestamp).toLocaleTimeString(locale === "vi" ? "vi-VN" : "en-US")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
