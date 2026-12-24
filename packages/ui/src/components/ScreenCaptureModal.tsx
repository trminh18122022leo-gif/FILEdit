import React, { useState } from "react";
import { Camera, Monitor, X } from "lucide-react";
import { useI18n } from "@filedit/i18n";

export interface ScreenCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (opts: { mode: "primary" | "all"; format: "png" | "pdf" }) => Promise<void>;
}

export function ScreenCaptureModal({ open, onClose, onCapture }: ScreenCaptureModalProps) {
  const { locale } = useI18n();
  const [mode, setMode] = useState<"primary" | "all">("all");
  const [format, setFormat] = useState<"png" | "pdf">("pdf");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const trigger = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onCapture({ mode, format });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label={locale === "vi" ? "Chụp màn hình đa màn hình" : "Multi-Screen Capture"}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 85,
        background: "rgba(20, 19, 18, 0.42)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="fd-surface"
        style={{ width: "min(440px, 94vw)", padding: 22, boxShadow: "var(--shadow-lg)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Camera size={18} strokeWidth={1.75} color="var(--accent)" />
            <h2 className="fd-font-display" style={{ fontSize: 17, fontWeight: 600, margin: 0 }}>
              {locale === "vi" ? "Chụp màn hình → PDF / PNG" : "Screen Capture → PDF / PNG"}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ border: "none", background: "transparent", color: "var(--text-secondary)", cursor: "pointer" }}>
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div style={{ display: "grid", gap: 12, marginBottom: 16 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
            <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
              {locale === "vi" ? "Phạm vi chụp" : "Capture area"}
            </span>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                type="button"
                onClick={() => setMode("all")}
                style={{
                  padding: "10px",
                  borderRadius: "var(--radius-sm)",
                  border: `1.5px solid ${mode === "all" ? "var(--accent)" : "var(--border-subtle)"}`,
                  background: mode === "all" ? "var(--accent-soft)" : "var(--bg-inset)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: 12,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Monitor size={14} strokeWidth={1.75} />
                <span>{locale === "vi" ? "Tất cả màn hình" : "All Screens"}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("primary")}
                style={{
                  padding: "10px",
                  borderRadius: "var(--radius-sm)",
                  border: `1.5px solid ${mode === "primary" ? "var(--accent)" : "var(--border-subtle)"}`,
                  background: mode === "primary" ? "var(--accent-soft)" : "var(--bg-inset)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: 12,
                }}
              >
                {locale === "vi" ? "Màn hình chính" : "Primary Screen"}
              </button>
            </div>
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
            <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
              {locale === "vi" ? "Định dạng xuất ngay" : "Output format"}
            </span>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {(["pdf", "png"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  style={{
                    padding: "9px",
                    borderRadius: "var(--radius-sm)",
                    border: `1.5px solid ${format === fmt ? "var(--accent)" : "var(--border-subtle)"}`,
                    background: format === fmt ? "var(--accent-soft)" : "var(--bg-inset)",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    fontWeight: 600,
                    fontSize: 12,
                    textTransform: "uppercase",
                  }}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </label>
        </div>

        {err && (
          <div style={{ marginBottom: 12, padding: 10, borderRadius: "var(--radius-sm)", background: "var(--danger-bg)", color: "var(--danger)", fontSize: 12 }}>
            {err}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void trigger()}
          className="fd-focus-ring"
          style={{
            width: "100%",
            padding: "10px 16px",
            borderRadius: "var(--radius-pill)",
            border: "none",
            background: "var(--accent)",
            color: "var(--text-on-accent)",
            fontWeight: 600,
            fontSize: 14,
            cursor: busy ? "wait" : "pointer",
          }}
        >
          {busy
            ? locale === "vi"
              ? "Đang chụp..."
              : "Capturing..."
            : locale === "vi"
              ? `Chụp & lưu ${format.toUpperCase()}`
              : `Capture & save ${format.toUpperCase()}`}
        </button>
      </div>
    </div>
  );
}
