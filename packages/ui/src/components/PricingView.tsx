import React, { useState } from "react";
import { ArrowLeft, Check, KeyRound, Loader2, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { PRO_PRICING, type BillingCycle, type LicenseState } from "@filedit/core";
import { useI18n } from "@filedit/i18n";

export interface PricingLocalizedPrice {
  formattedTotal: string;
  currencyCode: string;
  countryCode?: string | null;
}

export interface PricingBillingProps {
  enabled: boolean;
  environment?: "sandbox" | "production";
  pricesLoading: boolean;
  pricesError: string | null;
  localizedPrices: Partial<Record<BillingCycle, PricingLocalizedPrice>>;
  checkoutLoading: boolean;
  checkoutError: string | null;
  currentUser: { id: string; email?: string | null } | null;
  onRetryPrices: () => void;
  onSubscribe: (cycle: BillingCycle) => void;
  onSignOut?: () => void;
}

export interface PricingViewProps {
  licenseState: LicenseState;
  onBack: () => void;
  onActivateKey: (token: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  billing?: PricingBillingProps;
}

export function PricingView({ licenseState, onBack, onActivateKey, billing }: PricingViewProps) {
  const { locale } = useI18n();
  const [currency, setCurrency] = useState<"vnd" | "usd">(locale === "vi" ? "vnd" : "usd");
  const [cycle, setCycle] = useState<BillingCycle>("1y");
  const [keyInput, setKeyInput] = useState("");
  const [keyMsg, setKeyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [activating, setActivating] = useState(false);

  const selectedPlan = PRO_PRICING.find((p) => p.cycle === cycle) ?? PRO_PRICING[2]!;
  const billingEnabled = Boolean(billing?.enabled);
  const selectedLocalizedPrice = billingEnabled ? billing?.localizedPrices[selectedPlan.cycle] : undefined;
  const subscribeDisabled =
    !billing ||
    licenseState.tier === "pro" ||
    billing.checkoutLoading ||
    billing.pricesLoading ||
    (Boolean(billing.currentUser) && !selectedLocalizedPrice);

  const formatPrice = (usd: number, vnd: number) =>
    currency === "vnd" ? `${vnd.toLocaleString("vi-VN")} đ` : `$${usd.toFixed(2)}`;

  const cycleLabel = (c: BillingCycle) => {
    if (locale === "vi") {
      return c === "1m" ? "1 Tháng" : c === "3m" ? "3 Tháng" : "1 Năm";
    }
    return c === "1m" ? "1 Month" : c === "3m" ? "3 Months" : "1 Year";
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    setActivating(true);
    setKeyMsg(null);
    const res = await onActivateKey(keyInput.trim());
    setActivating(false);
    if (res.ok) {
      setKeyMsg({
        ok: true,
        text: locale === "vi" ? "Đã kích hoạt gói Pro ngoại tuyến thành công!" : "Pro license activated offline!",
      });
      setKeyInput("");
    } else {
      setKeyMsg({ ok: false, text: res.error });
    }
  };

  return (
    <div data-testid="pricing-view" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <button
          type="button"
          onClick={onBack}
          className="fd-focus-ring"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "7px 12px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          <ArrowLeft size={15} strokeWidth={1.75} />
          <span>{locale === "vi" ? "Về trang chủ" : "Back Home"}</span>
        </button>

        {billingEnabled ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {billing?.environment === "sandbox" && (
              <span
                data-testid="paddle-sandbox-badge"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: "var(--radius-pill)",
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                  border: "1px solid var(--accent-ring)",
                }}
              >
                SANDBOX
              </span>
            )}
            <span
              className="fd-font-mono"
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: "4px 10px",
                borderRadius: "var(--radius-pill)",
                background: "var(--bg-inset)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              {selectedLocalizedPrice
                ? `Paddle PPP • ${selectedLocalizedPrice.currencyCode}${selectedLocalizedPrice.countryCode ? ` (${selectedLocalizedPrice.countryCode})` : ""}`
                : "Paddle PPP"}
            </span>
          </div>
        ) : (
          <div
            style={{
              display: "inline-flex",
              padding: 3,
              borderRadius: "var(--radius-pill)",
              background: "var(--bg-inset)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {(["vnd", "usd"] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                style={{
                  padding: "5px 12px",
                  borderRadius: "var(--radius-pill)",
                  border: "none",
                  background: currency === cur ? "var(--bg-surface)" : "transparent",
                  color: currency === cur ? "var(--text-primary)" : "var(--text-secondary)",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {cur === "vnd" ? "VNĐ (PPP)" : "USD"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ textAlign: "center", maxWidth: 640, margin: "0 auto" }}>
        <h1 className="fd-font-display" style={{ fontSize: 32, fontWeight: 700, margin: 0, letterSpacing: "-0.025em" }}>
          {locale === "vi" ? "Bảng giá minh bạch — Zero Dark Pattern" : "Transparent Pricing — Zero Dark Patterns"}
        </h1>
        <p style={{ marginTop: 10, color: "var(--text-secondary)", fontSize: 15, lineHeight: 1.55 }}>
          {locale === "vi"
            ? "Toàn bộ 43+ công cụ cục bộ đều miễn phí thật: không watermark, không chặn nút lưu sau khi sửa. Chỉ gắn nhãn PRO công khai trước khi mở Batch > 5 tệp hoặc Preset nâng cao."
            : "All 43+ local-first tools are genuinely free: no watermarks and never locked Save buttons. PRO applies strictly to Batch > 5 files and advanced named presets, labeled upfront."}
        </p>
      </div>

      {/* Billing Cycle Selector */}
      <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
        {PRO_PRICING.map((plan) => {
          const active = cycle === plan.cycle;
          return (
            <button
              key={plan.cycle}
              type="button"
              data-testid={`cycle-${plan.cycle}`}
              onClick={() => setCycle(plan.cycle)}
              className="fd-focus-ring"
              style={{
                padding: "10px 18px",
                borderRadius: "var(--radius-pill)",
                border: `1.5px solid ${active ? "var(--accent)" : "var(--border-subtle)"}`,
                background: active ? "var(--accent-soft)" : "var(--bg-surface)",
                color: "var(--text-primary)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span>{cycleLabel(plan.cycle)}</span>
              {plan.savingsPercent > 0 && (
                <span
                  style={{
                    fontSize: 11,
                    padding: "2px 7px",
                    borderRadius: "var(--radius-pill)",
                    background: "var(--accent)",
                    color: "var(--text-on-accent)",
                    fontWeight: 700,
                  }}
                >
                  {plan.recommended
                    ? locale === "vi"
                      ? `Khuyên dùng • -${plan.savingsPercent}%`
                      : `Best • -${plan.savingsPercent}%`
                    : `-${plan.savingsPercent}%`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 2 Plans Grid: Free vs Pro */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 18,
          maxWidth: 820,
          width: "100%",
          margin: "0 auto",
        }}
      >
        {/* Free Plan */}
        <section className="fd-surface" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: "var(--radius-pill)",
                background: "var(--bg-inset)",
                color: "var(--text-secondary)",
              }}
            >
              {licenseState.tier === "free"
                ? locale === "vi"
                  ? "GÓI HIỆN TẠI"
                  : "CURRENT PLAN"
                : "FREE"}
            </span>
            <h2 className="fd-font-display" style={{ fontSize: 22, margin: "10px 0 4px" }}>
              Free
            </h2>
            <div className="fd-font-display" style={{ fontSize: 32, fontWeight: 700 }}>
              {currency === "vnd" ? "0 đ" : "$0"}
            </div>
          </div>

          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10, fontSize: 13 }}>
            {(locale === "vi"
              ? [
                  "Toàn bộ 43+ công cụ cục bộ (không watermark)",
                  "Tối đa 5 tệp / lần xử lý lô (Batch)",
                  "Lưu 1 Preset mặc định cho mỗi công cụ",
                  "100% offline — không gửi tệp lên máy chủ",
                  "Không bao giờ khóa nút Tải xuống / Lưu",
                ]
              : [
                  "All 43+ local-first tools (zero watermarks)",
                  "Up to 5 files per batch run",
                  "1 default preset per tool",
                  "100% offline — files never leave your device",
                  "Never locks Save or Download after editing",
                ]
            ).map((feat) => (
              <li key={feat} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <Check size={16} strokeWidth={1.75} color="var(--status-local)" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Pro Plan */}
        <section
          className="fd-surface"
          style={{
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 16,
            borderColor: "var(--accent)",
            borderWidth: 1.5,
            boxShadow: "var(--shadow-md)",
          }}
        >
          <div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: "var(--radius-pill)",
                background: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              {licenseState.tier === "pro"
                ? locale === "vi"
                  ? "ĐÃ KÍCH HOẠT PRO"
                  : "PRO ACTIVE"
                : selectedPlan.recommended
                  ? locale === "vi"
                    ? "KHUYÊN DÙNG • TIẾT KIỆM ~40%"
                    : "RECOMMENDED • SAVE ~40%"
                  : "PRO"}
            </span>
            <h2 className="fd-font-display" style={{ fontSize: 22, margin: "10px 0 4px" }}>
              FILEdit Pro
            </h2>
            {billingEnabled ? (
              billing?.pricesLoading ? (
                <div
                  data-testid="paddle-price-loading"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    minHeight: 42,
                    color: "var(--text-secondary)",
                    fontSize: 14,
                    fontWeight: 500,
                  }}
                >
                  <Loader2 size={16} strokeWidth={1.75} className="fd-spin" />
                  <span>{locale === "vi" ? "Đang tải giá theo khu vực..." : "Loading local price..."}</span>
                </div>
              ) : selectedLocalizedPrice ? (
                <div
                  data-testid="paddle-localized-price"
                  className="fd-font-display"
                  style={{ fontSize: 32, fontWeight: 700, color: "var(--accent)" }}
                >
                  {selectedLocalizedPrice.formattedTotal}
                  <span style={{ fontSize: 14, fontWeight: 500, color: "var(--text-secondary)", marginLeft: 6 }}>
                    / {cycleLabel(selectedPlan.cycle)}
                  </span>
                </div>
              ) : (
                <div
                  data-testid="paddle-price-error"
                  role="alert"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border-subtle)",
                    fontSize: 12,
                    color: "var(--danger)",
                  }}
                >
                  <span>
                    {billing?.pricesError ||
                      (locale === "vi"
                        ? "Không thể tải bảng giá theo khu vực."
                        : "Unable to load localized pricing.")}
                  </span>
                  <button
                    type="button"
                    data-testid="paddle-price-retry"
                    onClick={() => billing?.onRetryPrices()}
                    className="fd-focus-ring"
                    style={{
                      alignSelf: "flex-start",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 12px",
                      borderRadius: "var(--radius-pill)",
                      border: "1px solid var(--border-strong)",
                      background: "var(--bg-surface)",
                      color: "var(--text-primary)",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <RefreshCw size={13} strokeWidth={1.75} />
                    <span>{locale === "vi" ? "Thử lại" : "Retry"}</span>
                  </button>
                </div>
              )
            ) : (
              <div className="fd-font-display" style={{ fontSize: 32, fontWeight: 700, color: "var(--accent)" }}>
                {formatPrice(selectedPlan.usd, selectedPlan.vnd)}
                <span style={{ fontSize: 14, fontWeight: 500, color: "var(--text-secondary)", marginLeft: 6 }}>
                  / {cycleLabel(selectedPlan.cycle)}
                </span>
              </div>
            )}
          </div>

          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10, fontSize: 13 }}>
            {(locale === "vi"
              ? [
                  "Batch không giới hạn (50–500 tệp / lần)",
                  "Lưu nhiều Preset nâng cao theo tên riêng",
                  "Sẵn sàng mở khóa Workflow, OCR lô & Smart Redact (Phase 2B+)",
                  "Xác thực mã kích hoạt offline ECDSA P-256",
                  "Phát hành chính thức qua Microsoft Store IAP & MoR Web",
                ]
              : [
                  "Unlimited batch runs (50–500 files/run)",
                  "Unlimited named advanced presets",
                  "Ready for Workflows, Batch OCR & Smart Redact (Phase 2B+)",
                  "Offline cryptographic ECDSA P-256 key verification",
                  "Distributed via Microsoft Store IAP & Web MoR",
                ]
            ).map((feat) => (
              <li key={feat} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <Check size={16} strokeWidth={1.75} color="var(--accent)" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          {billingEnabled && billing ? (
            <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                type="button"
                data-testid="paddle-subscribe-button"
                disabled={subscribeDisabled}
                onClick={() => billing.onSubscribe(selectedPlan.cycle)}
                className="fd-focus-ring"
                style={{
                  width: "100%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "11px 18px",
                  borderRadius: "var(--radius-pill)",
                  border: "none",
                  background: "var(--accent)",
                  color: "var(--text-on-accent)",
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: subscribeDisabled ? "not-allowed" : "pointer",
                  opacity: subscribeDisabled ? 0.6 : 1,
                }}
              >
                {billing.checkoutLoading ? (
                  <>
                    <Loader2 size={15} strokeWidth={1.75} className="fd-spin" />
                    <span>{locale === "vi" ? "Đang mở thanh toán..." : "Opening checkout..."}</span>
                  </>
                ) : licenseState.tier === "pro" ? (
                  <span>{locale === "vi" ? "Gói Pro đang hoạt động" : "Pro is active"}</span>
                ) : (
                  <span>
                    {billing.currentUser
                      ? locale === "vi"
                        ? `Đăng ký FILEdit Pro (${cycleLabel(selectedPlan.cycle)})`
                        : `Subscribe to Pro (${cycleLabel(selectedPlan.cycle)})`
                      : locale === "vi"
                        ? "Đăng nhập & Đăng ký Pro"
                        : "Sign in & Subscribe"}
                  </span>
                )}
              </button>

              {billing.checkoutError && (
                <div role="alert" style={{ fontSize: 12, color: "var(--danger)", fontWeight: 500 }}>
                  {billing.checkoutError}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "8px 10px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--bg-inset)",
                  fontSize: 11,
                  color: "var(--text-secondary)",
                }}
              >
                {billing.currentUser ? (
                  <>
                    <span className="fd-font-mono" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {billing.currentUser.email || billing.currentUser.id}
                    </span>
                    {billing.onSignOut && (
                      <button
                        type="button"
                        onClick={billing.onSignOut}
                        className="fd-focus-ring"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          border: "none",
                          background: "transparent",
                          color: "var(--text-secondary)",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        <LogOut size={12} strokeWidth={1.75} />
                        <span>{locale === "vi" ? "Đăng xuất" : "Sign out"}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <span>
                    {locale === "vi"
                      ? "Yêu cầu đăng nhập trước khi mở cổng thanh toán Paddle."
                      : "Sign in required before opening Paddle checkout."}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div
              style={{
                marginTop: "auto",
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                background: "var(--bg-inset)",
                fontSize: 12,
                color: "var(--text-secondary)",
                lineHeight: 1.5,
              }}
            >
              {locale === "vi"
                ? `Kênh thanh toán phát hành: Microsoft Store IAP (SKU ${selectedPlan.storeSku}) hoặc cổng Web chính thức khi ra mắt v0.8. Không có nút thanh toán giả / sandbox.`
                : `Release billing channels: Microsoft Store IAP (${selectedPlan.storeSku}) or official Web checkout at v0.8 launch. Zero fake/sandbox checkout buttons.`}
            </div>
          )}
        </section>
      </div>

      {/* Offline License Key Activation (Real WebCrypto ECDSA P-256 verification) */}
      <section className="fd-surface" style={{ padding: 20, maxWidth: 820, width: "100%", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <KeyRound size={16} strokeWidth={1.75} color="var(--accent)" />
          <h3 className="fd-font-display" style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>
            {locale === "vi" ? "Kích hoạt bằng mã bản quyền offline (Web Key)" : "Activate with offline license key"}
          </h3>
        </div>
        <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 12px" }}>
          {locale === "vi"
            ? "Xác thực chữ ký số ECDSA P-256 ngay trên máy, không cần gửi dữ liệu ra ngoài."
            : "Verified locally via ECDSA P-256 WebCrypto signature with zero network requests."}
        </p>
        <form onSubmit={(e) => void handleActivate(e)} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input
            type="text"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="FD1.<payload>.<signature>"
            className="fd-font-mono fd-focus-ring"
            style={{
              flex: "1 1 280px",
              padding: "9px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-strong)",
              background: "var(--bg-inset)",
              color: "var(--text-primary)",
              fontSize: 12,
            }}
          />
          <button
            type="submit"
            disabled={activating || !keyInput.trim()}
            className="fd-focus-ring"
            style={{
              padding: "9px 16px",
              borderRadius: "var(--radius-pill)",
              border: "none",
              background: "var(--accent)",
              color: "var(--text-on-accent)",
              fontSize: 13,
              fontWeight: 600,
              cursor: activating ? "wait" : "pointer",
              opacity: !keyInput.trim() ? 0.55 : 1,
            }}
          >
            {locale === "vi" ? "Xác thực offline" : "Verify offline"}
          </button>
        </form>
        {keyMsg && (
          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              color: keyMsg.ok ? "var(--status-local)" : "var(--danger)",
              fontWeight: 500,
            }}
          >
            {keyMsg.text}
          </div>
        )}
      </section>

      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, fontSize: 12, color: "var(--status-local)" }}>
        <ShieldCheck size={15} strokeWidth={1.75} />
        <span>
          {locale === "vi"
            ? "Cam kết Zero Dark Pattern (Luật 10): Không bẫy paywall khi bấm Lưu."
            : "Zero Dark Pattern Guarantee (Rule 10): Never paywalls Save after editing."}
        </span>
      </div>
    </div>
  );
}
