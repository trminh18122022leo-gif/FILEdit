import React, { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useI18n } from "@filedit/i18n";

export interface FontCheckPageProps {
  onBack: () => void;
}

export function FontCheckPage({ onBack }: FontCheckPageProps) {
  const { t } = useI18n();
  const [loadedFonts, setLoadedFonts] = useState<string[]>([]);
  const [externalLinks, setExternalLinks] = useState<number>(0);

  useEffect(() => {
    const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).filter((el) => {
      const href = el.getAttribute("href") ?? "";
      return /^https?:\/\//i.test(href) && !href.startsWith(window.location.origin);
    });
    setExternalLinks(links.length);

    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        const names = Array.from(document.fonts)
          .filter((f) => f.status === "loaded")
          .map((f) => `${f.family} (${f.weight})`);
        setLoadedFonts(Array.from(new Set(names)));
      });
    }
  }, []);

  const samples = [
    { label: "Be Vietnam Pro — Regular (400)", fontFamily: "var(--font-sans)", weight: 400 },
    { label: "Be Vietnam Pro — Medium (500)", fontFamily: "var(--font-sans)", weight: 500 },
    { label: "Be Vietnam Pro — SemiBold (600)", fontFamily: "var(--font-sans)", weight: 600 },
    { label: "Be Vietnam Pro — Bold (700)", fontFamily: "var(--font-sans)", weight: 700 },
    {
      label: "Plus Jakarta Sans Variable — Display (700)",
      fontFamily: "var(--font-display)",
      weight: 700,
    },
    {
      label: "JetBrains Mono Variable — Code (500)",
      fontFamily: "var(--font-mono)",
      weight: 500,
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <button
        type="button"
        onClick={onBack}
        className="fd-focus-ring"
        style={{
          alignSelf: "flex-start",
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
        <span>{t.backHome}</span>
      </button>

      <div>
        <h1 className="fd-font-display" style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
          {t.fontCheckTitle}
        </h1>
        <div
          style={{
            marginTop: 8,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "5px 12px",
            borderRadius: "var(--radius-pill)",
            background: "var(--status-local-bg)",
            color: "var(--status-local)",
            border: "1px solid var(--status-local-border)",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={14} strokeWidth={1.75} />
          <span data-testid="external-font-links">
            External font CDN stylesheets: {externalLinks} (must be 0)
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gap: 12 }}>
        {samples.map((s) => (
          <div key={s.label} className="fd-surface" style={{ padding: "18px 20px" }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
              {s.label}
            </div>
            <div
              data-testid="font-check-sample"
              style={{
                fontFamily: s.fontFamily,
                fontWeight: s.weight,
                fontSize: "clamp(20px, 2.8vw, 28px)",
                lineHeight: 1.4,
              }}
            >
              {t.fontCheckSample}
            </div>
            <div
              style={{
                fontFamily: s.fontFamily,
                fontWeight: s.weight,
                fontSize: 14,
                color: "var(--text-secondary)",
                marginTop: 6,
              }}
            >
              Nguyễn Văn A — Cộng hòa Xã hội Chủ nghĩa Việt Nam • Số CCCD: 001099000123 • 100% cục bộ
            </div>
          </div>
        ))}
      </div>

      <section className="fd-surface" style={{ padding: 18 }}>
        <h2 style={{ fontSize: 14, fontWeight: 600, margin: "0 0 8px" }}>
          Loaded Offline Font Faces ({loadedFonts.length})
        </h2>
        <div
          className="fd-font-mono"
          style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.7 }}
        >
          {loadedFonts.length === 0 ? "Checking..." : loadedFonts.join(" • ")}
        </div>
      </section>
    </div>
  );
}
