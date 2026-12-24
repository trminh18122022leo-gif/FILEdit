import React from "react";
import { Camera, Clock, Crown, Globe, Moon, Search, Sun, Type } from "lucide-react";
import { useI18n } from "@filedit/i18n";
import shieldLocalSvg from "../assets/shield-local.svg";

export type ThemeMode = "light" | "dark";

export interface AppShellProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenPalette: () => void;
  onGoHome: () => void;
  onOpenFontCheck: () => void;
  onOpenHistory?: () => void;
  onOpenCapture?: () => void;
  onOpenPricing?: () => void;
  children: React.ReactNode;
}

export function BrandLogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      aria-hidden="true"
      style={{ display: "block", flexShrink: 0 }}
    >
      <defs>
        <linearGradient id="fdLogoBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#292524" />
          <stop offset="100%" stopColor="#141211" />
        </linearGradient>
        <linearGradient id="fdLogoAccent" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EB8A68" />
          <stop offset="100%" stopColor="#C85D3B" />
        </linearGradient>
      </defs>
      <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#fdLogoBg)" />
      <rect
        x="132"
        y="108"
        width="212"
        height="272"
        rx="32"
        fill="rgba(255,255,255,0.12)"
      />
      <rect x="164" y="136" width="216" height="272" rx="34" fill="#FAF8F5" />
      <rect x="204" y="186" width="136" height="28" rx="14" fill="url(#fdLogoAccent)" />
      <rect x="204" y="240" width="96" height="24" rx="12" fill="#292524" />
      <rect x="204" y="290" width="60" height="24" rx="12" fill="#A8A29E" />
      <circle cx="322" cy="302" r="16" fill="url(#fdLogoAccent)" />
    </svg>
  );
}

export function AppShell({
  theme,
  onToggleTheme,
  onOpenPalette,
  onGoHome,
  onOpenFontCheck,
  onOpenHistory,
  onOpenCapture,
  onOpenPricing,
  children,
}: AppShellProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-canvas)",
        color: "var(--text-primary)",
      }}
    >
      {/* Glass Topbar */}
      <header
        className="fd-glass"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          borderTop: "none",
          borderLeft: "none",
          borderRight: "none",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: "0 auto",
            padding: "10px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <button
            type="button"
            onClick={onGoHome}
            className="fd-focus-ring"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              border: "none",
              background: "transparent",
              color: "inherit",
              cursor: "pointer",
              padding: "4px 6px",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <BrandLogoMark size={30} />
            <div style={{ textAlign: "left", lineHeight: 1.15 }}>
              <div
                className="fd-font-display"
                style={{ fontWeight: 700, fontSize: 16, letterSpacing: "-0.02em" }}
              >
                FILEdit
              </div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Local-First</div>
            </div>
          </button>

          {/* Search trigger */}
          <button
            type="button"
            onClick={onOpenPalette}
            data-testid="open-command-palette"
            className="fd-focus-ring"
            style={{
              flex: "1 1 320px",
              maxWidth: 440,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "8px 12px",
              borderRadius: "var(--radius-pill)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-secondary)",
              fontSize: 13,
              cursor: "pointer",
              transition: "border-color var(--dur-fast) var(--ease-apple)",
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 8, overflow: "hidden" }}>
              <Search size={15} strokeWidth={1.75} />
              <span
                style={{
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {t.searchPlaceholder}
              </span>
            </span>
            <kbd
              className="fd-font-mono"
              style={{
                fontSize: 11,
                padding: "2px 7px",
                borderRadius: 6,
                background: "var(--bg-inset)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
                flexShrink: 0,
              }}
            >
              {t.searchHint}
            </kbd>
          </button>

          {/* Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {onOpenCapture && (
              <button
                type="button"
                onClick={onOpenCapture}
                title={t.captureButton}
                aria-label={t.captureButton}
                data-testid="open-capture-button"
                className="fd-focus-ring"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 34,
                  height: 34,
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-surface)",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                }}
              >
                <Camera size={15} strokeWidth={1.75} />
              </button>
            )}

            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                title={t.historyButton}
                aria-label={t.historyButton}
                data-testid="open-history-button"
                className="fd-focus-ring"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 34,
                  height: 34,
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-surface)",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                }}
              >
                <Clock size={15} strokeWidth={1.75} />
              </button>
            )}

            {onOpenPricing && (
              <button
                type="button"
                onClick={onOpenPricing}
                data-testid="open-pricing-button"
                className="fd-focus-ring"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "7px 10px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--accent-ring)",
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Crown size={14} strokeWidth={1.75} />
                <span>{t.pricingButton}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenFontCheck}
              title={t.fontCheckLink}
              className="fd-focus-ring"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 10px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-secondary)",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              <Type size={14} strokeWidth={1.75} />
              <span>Aa</span>
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
              data-testid="toggle-locale"
              className="fd-focus-ring"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 10px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Globe size={14} strokeWidth={1.75} />
              <span>{locale.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              data-testid="toggle-theme"
              aria-label={theme === "light" ? t.themeDark : t.themeLight}
              className="fd-focus-ring"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 34,
                height: 34,
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                cursor: "pointer",
              }}
            >
              {theme === "light" ? (
                <Moon size={15} strokeWidth={1.75} />
              ) : (
                <Sun size={15} strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 1180,
          margin: "0 auto",
          padding: "28px 20px 40px",
        }}
      >
        {children}
      </main>

      {/* Privacy Status Bar */}
      <footer
        className="fd-glass"
        data-testid="privacy-status-bar"
        style={{
          position: "relative",
          zIndex: 35,
          borderLeft: "none",
          borderRight: "none",
          borderBottom: "none",
          borderTop: "1px solid var(--border-subtle)",
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: "0 auto",
            padding: "8px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 12,
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img src={shieldLocalSvg} alt="" width={16} height={16} />
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "var(--status-local)",
                boxShadow: "0 0 0 3px var(--status-local-bg)",
                display: "inline-block",
              }}
            />
            <span style={{ color: "var(--text-primary)", fontWeight: 500 }}>
              {t.statusLocal}
            </span>
          </div>
          <span className="fd-font-mono" style={{ color: "var(--text-muted)", fontSize: 11 }}>
            {t.footerMeta}
          </span>
        </div>
      </footer>
    </div>
  );
}
