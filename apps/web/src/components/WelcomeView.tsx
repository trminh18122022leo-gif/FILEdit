import React from "react";
import { ArrowLeft, CheckCircle2, Clock, RefreshCw, ShieldCheck } from "lucide-react";
import type { LicenseState } from "@filedit/core";
import { useI18n } from "@filedit/i18n";
import type { AuthUser, SubscriptionSyncResult } from "../lib/auth/session";

export interface WelcomeViewProps {
  checkoutStatus?: string | null;
  licenseState: LicenseState;
  currentUser: AuthUser | null;
  syncing: boolean;
  syncResult: SubscriptionSyncResult | null;
  onSync: () => void;
  onGoHome: () => void;
  onOpenPricing: () => void;
}

export function WelcomeView({
  checkoutStatus,
  licenseState,
  currentUser,
  syncing,
  syncResult,
  onSync,
  onGoHome,
  onOpenPricing,
}: WelcomeViewProps) {
  const { locale } = useI18n();
  const isCheckoutSuccess = checkoutStatus === "success";
  const isVerifiedPro = licenseState.tier === "pro";

  return (
    <div
      data-testid="welcome-view"
      style={{
        maxWidth: 620,
        margin: "24px auto",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <section
        className="fd-surface"
        style={{
          padding: 28,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 14,
          boxShadow: "var(--shadow-md)",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: "var(--radius-md)",
            background: isVerifiedPro
              ? "var(--status-local-bg)"
              : isCheckoutSuccess
                ? "var(--accent-soft)"
                : "var(--bg-inset)",
            color: isVerifiedPro
              ? "var(--status-local)"
              : isCheckoutSuccess
                ? "var(--accent)"
                : "var(--text-primary)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isVerifiedPro ? (
            <CheckCircle2 size={26} strokeWidth={1.75} />
          ) : isCheckoutSuccess ? (
            syncing ? (
              <RefreshCw size={24} strokeWidth={1.75} className="fd-spin" />
            ) : (
              <Clock size={24} strokeWidth={1.75} />
            )
          ) : (
            <ShieldCheck size={24} strokeWidth={1.75} />
          )}
        </div>

        <h1
          className="fd-font-display"
          style={{ fontSize: 24, fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}
        >
          {isVerifiedPro
            ? locale === "vi"
              ? "FILEdit Pro đã được xác nhận"
              : "FILEdit Pro is active"
            : isCheckoutSuccess
              ? locale === "vi"
                ? "Đang xác nhận thanh toán"
                : "Confirming your payment"
              : locale === "vi"
                ? "Chào mừng đến với FILEdit"
                : "Welcome to FILEdit"}
        </h1>

        <p style={{ margin: 0, fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.6, maxWidth: 480 }}>
          {isVerifiedPro
            ? locale === "vi"
              ? "Trạng thái gói Pro đã được đồng bộ và xác thực thành công. Bạn có thể sử dụng batch không giới hạn và các tính năng Pro ngay bây giờ."
              : "Your Pro entitlement has been verified and synced. Unlimited batch runs and Pro features are ready."
            : isCheckoutSuccess
              ? locale === "vi"
                ? "Cảm ơn bạn! Gói Pro chỉ được mở khóa sau khi máy chủ xác nhận webhook thanh toán từ Paddle (không tự kích hoạt từ phía trình duyệt)."
                : "Thank you! Pro access unlocks strictly after our server verifies the Paddle payment webhook (never from client URL parameters)."
              : locale === "vi"
                ? "Mọi công cụ cục bộ đều chạy riêng tư ngay trên thiết bị của bạn."
                : "All local-first tools run privately right on your device."}
        </p>

        {isCheckoutSuccess && !isVerifiedPro && (
          <div
            data-testid="welcome-pending-banner"
            style={{
              width: "100%",
              padding: "11px 14px",
              borderRadius: "var(--radius-sm)",
              background: "var(--bg-inset)",
              border: "1px solid var(--border-subtle)",
              fontSize: 12,
              color: "var(--text-secondary)",
              lineHeight: 1.5,
              textAlign: "left",
            }}
          >
            <div>
              <strong>{locale === "vi" ? "Trạng thái:" : "Status:"}</strong>{" "}
              {syncing
                ? locale === "vi"
                  ? "Đang đồng bộ trạng thái gói từ máy chủ..."
                  : "Syncing subscription status from server..."
                : syncResult?.message ||
                  (locale === "vi"
                    ? "Chờ xác nhận từ backend (gói hiện tại vẫn là Free cho tới khi webhook được xác thực)."
                    : "Awaiting backend verification (plan remains Free until webhook confirmation).")}
            </div>
            {currentUser && (
              <div className="fd-font-mono" style={{ marginTop: 4, fontSize: 11, color: "var(--text-muted)" }}>
                {currentUser.email} • {currentUser.id}
              </div>
            )}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
          {isCheckoutSuccess && !isVerifiedPro && (
            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              data-testid="welcome-retry-sync"
              className="fd-focus-ring"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 16px",
                borderRadius: "var(--radius-pill)",
                border: "none",
                background: "var(--accent)",
                color: "var(--text-on-accent)",
                fontSize: 13,
                fontWeight: 600,
                cursor: syncing ? "wait" : "pointer",
              }}
            >
              <RefreshCw size={14} strokeWidth={1.75} className={syncing ? "fd-spin" : undefined} />
              <span>{locale === "vi" ? "Kiểm tra lại trạng thái" : "Check status again"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onGoHome}
            className="fd-focus-ring"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 16px",
              borderRadius: "var(--radius-pill)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <ArrowLeft size={14} strokeWidth={1.75} />
            <span>{locale === "vi" ? "Về trang chủ" : "Back Home"}</span>
          </button>

          {!isVerifiedPro && (
            <button
              type="button"
              onClick={onOpenPricing}
              className="fd-focus-ring"
              style={{
                padding: "9px 14px",
                borderRadius: "var(--radius-pill)",
                border: "none",
                background: "transparent",
                color: "var(--accent)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {locale === "vi" ? "Xem bảng giá" : "View pricing"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
