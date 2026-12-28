import React, { useEffect, useState } from "react";
import { Lock, X } from "lucide-react";
import { useI18n } from "@filedit/i18n";
import { signInLocalSession, type AuthUser } from "../lib/auth/session";

export interface AuthDialogProps {
  open: boolean;
  sandboxMode?: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthDialog({ open, sandboxMode = false, onClose, onAuthenticated }: AuthDialogProps) {
  const { locale } = useI18n();
  const [email, setEmail] = useState("");
  const [customId, setCustomId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setError(null);
      setSubmitting(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        locale === "vi"
          ? "Vui lòng nhập địa chỉ email hợp lệ để tiếp tục."
          : "Please enter a valid email address to continue."
      );
      return;
    }

    setSubmitting(true);
    try {
      const user = await signInLocalSession(trimmedEmail, customId.trim() || undefined);
      onAuthenticated(user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === "vi"
            ? "Không thể tạo phiên đăng nhập."
            : "Unable to create sign-in session."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-dialog-title"
      data-testid="auth-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "rgba(20, 19, 18, 0.56)",
        backdropFilter: "blur(6px)",
      }}
    >
      <div
        className="fd-surface"
        style={{
          width: "100%",
          maxWidth: 420,
          padding: 24,
          boxShadow: "var(--shadow-lg)",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: "var(--radius-sm)",
                background: "var(--accent-soft)",
                color: "var(--accent)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Lock size={16} strokeWidth={1.75} />
            </div>
            <div>
              <h2
                id="auth-dialog-title"
                className="fd-font-display"
                style={{ fontSize: 17, fontWeight: 700, margin: 0 }}
              >
                {locale === "vi" ? "Đăng nhập trước khi thanh toán" : "Sign in before checkout"}
              </h2>
              <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
                {locale === "vi"
                  ? "Cần gắn mã tài khoản (userId) để hệ thống đối soát gói Pro."
                  : "A user account ID is required to link your Pro subscription."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === "vi" ? "Đóng" : "Close"}
            className="fd-focus-ring"
            style={{
              width: 30,
              height: 30,
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-inset)",
              color: "var(--text-secondary)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>

        {sandboxMode && (
          <div
            style={{
              padding: "8px 10px",
              borderRadius: "var(--radius-sm)",
              background: "var(--bg-inset)",
              border: "1px solid var(--border-subtle)",
              fontSize: 12,
              color: "var(--text-secondary)",
              lineHeight: 1.45,
            }}
          >
            {locale === "vi"
              ? "Chế độ kiểm thử nội bộ (Sandbox): tạo phiên tạm trong tab này, không lưu mật khẩu."
              : "Internal Sandbox mode: creates a temporary session for this tab without storing passwords."}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 12, fontWeight: 600 }}>
            <span>Email *</span>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              data-testid="auth-email-input"
              className="fd-focus-ring"
              style={{
                padding: "9px 12px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-strong)",
                background: "var(--bg-inset)",
                color: "var(--text-primary)",
                fontSize: 13,
              }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 12, fontWeight: 600 }}>
            <span>
              {locale === "vi" ? "Mã người dùng (tùy chọn)" : "User ID (optional)"}
            </span>
            <input
              type="text"
              value={customId}
              onChange={(e) => setCustomId(e.target.value)}
              placeholder={locale === "vi" ? "Tự động tạo từ email nếu để trống" : "Auto-derived from email if empty"}
              data-testid="auth-userid-input"
              className="fd-font-mono fd-focus-ring"
              style={{
                padding: "9px 12px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-inset)",
                color: "var(--text-primary)",
                fontSize: 12,
              }}
            />
          </label>

          {error && (
            <div role="alert" style={{ fontSize: 12, color: "var(--danger)", fontWeight: 500 }}>
              {error}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
            <button
              type="button"
              onClick={onClose}
              className="fd-focus-ring"
              style={{
                padding: "8px 14px",
                borderRadius: "var(--radius-pill)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-secondary)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {locale === "vi" ? "Hủy" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={submitting}
              data-testid="auth-submit-button"
              className="fd-focus-ring"
              style={{
                padding: "8px 16px",
                borderRadius: "var(--radius-pill)",
                border: "none",
                background: "var(--accent)",
                color: "var(--text-on-accent)",
                fontSize: 13,
                fontWeight: 600,
                cursor: submitting ? "wait" : "pointer",
              }}
            >
              {submitting
                ? locale === "vi"
                  ? "Đang xác nhận..."
                  : "Signing in..."
                : locale === "vi"
                  ? "Tiếp tục thanh toán"
                  : "Continue to checkout"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
