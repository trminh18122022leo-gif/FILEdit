import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Lock, Search, ShieldCheck, Star } from "lucide-react";
import { normalizeVietnamese, useI18n } from "@filedit/i18n";
import type { ToolManifest } from "@filedit/plugin-sdk";

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  manifests: ToolManifest[];
  favorites: string[];
  onSelectTool: (id: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  manifests,
  favorites,
  onSelectTool,
}: CommandPaletteProps) {
  const { locale, t } = useI18n();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = normalizeVietnamese(query);
    if (!q) return manifests;
    const tokens = q.split(" ");
    return manifests.filter((m) => {
      const hay = normalizeVietnamese(
        [m.id, m.name.vi, m.name.en, m.description.vi, m.description.en, ...m.keywords].join(" ")
      );
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [manifests, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      onSelectTool(results[activeIndex]!.id);
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.paletteTitle}
      data-testid="command-palette"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "rgba(20, 19, 18, 0.42)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        padding: "12vh 16px 24px",
      }}
    >
      <div
        className="fd-glass"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        style={{
          width: "100%",
          maxWidth: 620,
          borderRadius: "var(--radius-lg)",
          overflow: "hidden",
          background: "var(--bg-surface)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 18px",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <Search size={18} strokeWidth={1.75} color="var(--accent)" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="fd-palette-list"
            data-testid="command-palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            style={{
              flex: 1,
              border: "none",
              outline: "none",
              background: "transparent",
              color: "var(--text-primary)",
              fontSize: 15,
              fontFamily: "var(--font-sans)",
            }}
          />
          <kbd
            className="fd-font-mono"
            style={{
              fontSize: 11,
              padding: "3px 7px",
              borderRadius: 6,
              background: "var(--bg-inset)",
              color: "var(--text-muted)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            Esc
          </kbd>
        </div>

        <ul
          id="fd-palette-list"
          role="listbox"
          style={{
            listStyle: "none",
            margin: 0,
            padding: 8,
            maxHeight: 360,
            overflowY: "auto",
          }}
        >
          {results.length === 0 ? (
            <li
              style={{
                padding: "28px 16px",
                textAlign: "center",
                color: "var(--text-muted)",
                fontSize: 14,
              }}
            >
              {t.paletteEmpty}
            </li>
          ) : (
            results.map((m, idx) => {
              const active = idx === activeIndex;
              const isFav = favorites.includes(m.id);
              return (
                <li key={m.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onSelectTool(m.id);
                      onClose();
                    }}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "11px 12px",
                      borderRadius: "var(--radius-sm)",
                      border: "none",
                      cursor: "pointer",
                      textAlign: "left",
                      background: active ? "var(--accent-soft)" : "transparent",
                      color: "var(--text-primary)",
                      transition: "background var(--dur-fast) var(--ease-apple)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{m.name[locale]}</span>
                        {isFav && (
                          <Star
                            size={12}
                            strokeWidth={1.75}
                            fill="var(--accent)"
                            color="var(--accent)"
                          />
                        )}
                        {m.tier === "pro" && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "1px 6px",
                              borderRadius: 6,
                              background: "var(--accent-soft)",
                              color: "var(--accent)",
                            }}
                          >
                            {t.badgePro}
                          </span>
                        )}
                        <span
                          className="fd-font-mono"
                          style={{ fontSize: 11, color: "var(--text-muted)" }}
                        >
                          {m.id}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          marginTop: 2,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {m.description[locale]}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      {m.capabilities.sendsDataOffDevice ? (
                        <Lock size={14} strokeWidth={1.75} color="var(--status-server)" />
                      ) : (
                        <ShieldCheck size={14} strokeWidth={1.75} color="var(--status-local)" />
                      )}
                      <ArrowRight
                        size={14}
                        strokeWidth={1.75}
                        color={active ? "var(--accent)" : "var(--text-muted)"}
                      />
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "8px 16px",
            borderTop: "1px solid var(--border-subtle)",
            background: "var(--bg-inset)",
            fontSize: 11,
            color: "var(--text-muted)",
          }}
        >
          <span>{t.paletteNavigate}</span>
          <span>{t.paletteClose}</span>
        </div>
      </div>
    </div>
  );
}
