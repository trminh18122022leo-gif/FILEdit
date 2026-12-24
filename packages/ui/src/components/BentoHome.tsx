import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  FileCog,
  FileText,
  Film,
  PenTool,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
  X,
} from "lucide-react";
import { detectMagicBytes } from "@filedit/core";
import { useI18n } from "@filedit/i18n";
import type { ToolManifest } from "@filedit/plugin-sdk";
import dropzoneEmptySvg from "../assets/dropzone-empty.svg";

export interface BentoHomeProps {
  manifests: ToolManifest[];
  recentIds: string[];
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  onSelectTool: (id: string, preloadedFiles?: File[]) => void;
}

interface DroppedSummary {
  files: File[];
  detectedMime: string;
}

export function BentoHome({
  manifests,
  recentIds,
  favoriteIds,
  onToggleFavorite,
  onSelectTool,
}: BentoHomeProps) {
  const { locale, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [dropped, setDropped] = useState<DroppedSummary | null>(null);

  const handleIncomingFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const files = Array.from(list);
    const first = files[0]!;
    const head = new Uint8Array(await first.slice(0, 512).arrayBuffer());
    const detected = detectMagicBytes(head);
    setDropped({ files, detectedMime: detected.mime });
  };

  const matchedManifests = useMemo(() => {
    if (!dropped) return [];
    return manifests.filter((m) =>
      m.inputs.accept.some((a) => {
        if (a === "*/*") return true;
        if (a.endsWith("/*")) return dropped.detectedMime.startsWith(a.slice(0, -1));
        return a === dropped.detectedMime;
      })
    );
  }, [dropped, manifests]);

  const pinnedIds = useMemo(() => {
    const merged = [...favoriteIds, ...recentIds.filter((id) => !favoriteIds.includes(id))];
    return merged.slice(0, 6);
  }, [favoriteIds, recentIds]);

  const pinnedManifests = useMemo(() => {
    if (pinnedIds.length > 0) {
      return pinnedIds
        .map((id) => manifests.find((m) => m.id === id))
        .filter((m): m is ToolManifest => Boolean(m));
    }
    const featuredIds = [
      "pdf.merge",
      "pdf.split",
      "pdf.watermark",
      "convert.xps2pdf",
      "security.protect",
      "optimize.repair",
    ];
    const featured = featuredIds
      .map((id) => manifests.find((m) => m.id === id))
      .filter((m): m is ToolManifest => Boolean(m));
    return featured.length > 0 ? featured : manifests.slice(0, 6);
  }, [manifests, pinnedIds]);

  const bentoGroups = useMemo(
    () => [
      {
        key: "pdfCore",
        title: t.categories.pdfCore.title,
        desc: t.categories.pdfCore.desc,
        icon: FileText,
        tools: manifests.filter((m) => m.category === "organize" || m.category === "optimize"),
        plannedCount: 27,
      },
      {
        key: "editForms",
        title: t.categories.editForms.title,
        desc: t.categories.editForms.desc,
        icon: PenTool,
        tools: manifests.filter((m) => m.category === "edit"),
        plannedCount: 22,
      },
      {
        key: "securityOcr",
        title: t.categories.securityOcr.title,
        desc: t.categories.securityOcr.desc,
        icon: ShieldCheck,
        tools: manifests.filter(
          (m) => m.category === "security" || m.category === "ocr" || m.category === "sign"
        ),
        plannedCount: 13,
      },
      {
        key: "convertOffice",
        title: t.categories.convertOffice.title,
        desc: t.categories.convertOffice.desc,
        icon: FileCog,
        tools: manifests.filter((m) => m.category === "convert"),
        plannedCount: 16,
      },
      {
        key: "mediaImages",
        title: t.categories.mediaImages.title,
        desc: t.categories.mediaImages.desc,
        icon: Film,
        tools: manifests.filter((m) => m.category === "media"),
        plannedCount: 21,
      },
      {
        key: "aiWorkflows",
        title: t.categories.aiWorkflows.title,
        desc: t.categories.aiWorkflows.desc,
        icon: Sparkles,
        tools: manifests.filter((m) => m.category === "ai" || m.category === "utility"),
        plannedCount: 15,
      },
    ],
    [manifests, t]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {/* Hero + Smart Magic-Byte Dropzone */}
      <section style={{ textAlign: "center", paddingTop: 6 }}>
        <h1
          className="fd-font-display"
          style={{
            fontSize: "clamp(26px, 3.6vw, 40px)",
            fontWeight: 700,
            letterSpacing: "-0.03em",
            lineHeight: 1.12,
            margin: 0,
          }}
        >
          {t.appTagline}
        </h1>
        <p
          style={{
            marginTop: 10,
            marginBottom: 22,
            color: "var(--text-secondary)",
            fontSize: 15,
          }}
        >
          {t.dropzoneSubtitle}
        </p>

        <div
          data-testid="smart-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleIncomingFiles(e.dataTransfer.files);
          }}
          className="fd-surface"
          style={{
            padding: "28px 24px",
            borderRadius: "var(--radius-lg)",
            borderStyle: "dashed",
            borderWidth: 1.5,
            borderColor: dragging ? "var(--accent)" : "var(--border-strong)",
            background: dragging ? "var(--accent-soft)" : "var(--bg-surface)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
            boxShadow: dragging ? "var(--shadow-md)" : "var(--shadow-sm)",
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            style={{ display: "none" }}
            onChange={(e) => void handleIncomingFiles(e.target.files)}
          />

          {!dropped ? (
            <>
              <img
                src={dropzoneEmptySvg}
                alt=""
                width={140}
                height={94}
                style={{ opacity: 0.96, userSelect: "none" }}
              />
              <div style={{ fontWeight: 600, fontSize: 16 }}>{t.dropzoneTitle}</div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="fd-focus-ring"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 20px",
                  borderRadius: "var(--radius-pill)",
                  border: "none",
                  background: "var(--accent)",
                  color: "var(--text-on-accent)",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(217, 119, 87, 0.35)",
                  transition: "background var(--dur-fast) var(--ease-apple)",
                }}
              >
                <Upload size={16} strokeWidth={1.75} />
                <span>{t.dropzoneButton}</span>
              </button>
            </>
          ) : (
            <div style={{ width: "100%", textAlign: "left" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 12,
                  gap: 12,
                }}
              >
                <div>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{t.dropzoneMatched}</span>
                  <span
                    className="fd-font-mono"
                    style={{
                      marginLeft: 10,
                      fontSize: 11,
                      padding: "2px 8px",
                      borderRadius: "var(--radius-pill)",
                      background: "var(--status-local-bg)",
                      color: "var(--status-local)",
                      border: "1px solid var(--status-local-border)",
                    }}
                  >
                    {dropped.detectedMime} • {dropped.files.length} file
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDropped(null)}
                  className="fd-focus-ring"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "5px 10px",
                    borderRadius: "var(--radius-pill)",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-inset)",
                    color: "var(--text-secondary)",
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  <X size={13} strokeWidth={1.75} />
                  <span>{t.dropzoneClear}</span>
                </button>
              </div>

              {matchedManifests.length === 0 ? (
                <div style={{ color: "var(--text-muted)", fontSize: 14 }}>
                  {t.dropzoneUnsupported}
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                    gap: 10,
                  }}
                >
                  {matchedManifests.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectTool(m.id, dropped.files)}
                      className="fd-surface fd-surface-interactive fd-focus-ring"
                      style={{
                        padding: "12px 14px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        cursor: "pointer",
                        color: "var(--text-primary)",
                        textAlign: "left",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{m.name[locale]}</div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{m.id}</div>
                      </div>
                      <ArrowRight size={15} strokeWidth={1.75} color="var(--accent)" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Active Vertical-Slice Tools + Recent / Favorites */}
      <section>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
          }}
        >
          <h2
            className="fd-font-display"
            style={{ fontSize: 16, fontWeight: 600, margin: 0, letterSpacing: "-0.01em" }}
          >
            {pinnedManifests.length > 0 ? t.recentAndFavorites : t.activeToolsHeading}
          </h2>
          <span
            className="fd-font-mono"
            style={{ fontSize: 11, color: "var(--status-local)", fontWeight: 500 }}
          >
            {manifests.length} {locale === "vi" ? "công cụ sẵn sàng cục bộ" : "local tools ready"}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: 14,
          }}
        >
          {(pinnedManifests.length > 0 ? pinnedManifests : manifests.slice(0, 6)).map((m) => {
            const isFav = favoriteIds.includes(m.id);
            return (
              <div
                key={m.id}
                className="fd-surface fd-surface-interactive"
                style={{
                  padding: 18,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 14,
                  position: "relative",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "2px 7px",
                          borderRadius: "var(--radius-pill)",
                          background: "var(--status-local-bg)",
                          color: "var(--status-local)",
                          border: "1px solid var(--status-local-border)",
                        }}
                      >
                        {t.badgeLocal}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "2px 7px",
                          borderRadius: "var(--radius-pill)",
                          background:
                            m.tier === "pro" ? "var(--accent-soft)" : "var(--bg-inset)",
                          color: m.tier === "pro" ? "var(--accent)" : "var(--text-secondary)",
                        }}
                      >
                        {m.tier === "pro" ? t.badgePro : t.badgeFree}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label={isFav ? "Unstar" : "Star"}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(m.id);
                      }}
                      className="fd-focus-ring"
                      style={{
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        padding: 4,
                        borderRadius: 6,
                        color: isFav ? "var(--accent)" : "var(--text-muted)",
                      }}
                    >
                      <Star
                        size={15}
                        strokeWidth={1.75}
                        fill={isFav ? "var(--accent)" : "none"}
                      />
                    </button>
                  </div>

                  <h3
                    className="fd-font-display"
                    style={{ fontSize: 17, fontWeight: 600, margin: "12px 0 6px" }}
                  >
                    {m.name[locale]}
                  </h3>
                  <p
                    style={{
                      fontSize: 13,
                      lineHeight: 1.5,
                      color: "var(--text-secondary)",
                      margin: 0,
                    }}
                  >
                    {m.description[locale]}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`open-tool-${m.id}`}
                  onClick={() => onSelectTool(m.id)}
                  className="fd-focus-ring"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-inset)",
                    color: "var(--text-primary)",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <span className="fd-font-mono" style={{ fontSize: 12 }}>
                    {m.id}
                  </span>
                  <ArrowRight size={15} strokeWidth={1.75} color="var(--accent)" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6 Minimal Bento Groups */}
      <section>
        <h2
          className="fd-font-display"
          style={{ fontSize: 16, fontWeight: 600, margin: "0 0 12px", letterSpacing: "-0.01em" }}
        >
          {t.allCategories}
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: 14,
          }}
        >
          {bentoGroups.map((group) => {
            const Icon = group.icon;
            return (
              <div
                key={group.key}
                className="fd-surface"
                style={{
                  padding: 18,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: "var(--radius-sm)",
                        background: "var(--accent-soft)",
                        color: "var(--accent)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon size={18} strokeWidth={1.75} />
                    </div>
                    <h3
                      className="fd-font-display"
                      style={{ fontSize: 15, fontWeight: 600, margin: 0 }}
                    >
                      {group.title}
                    </h3>
                  </div>
                  <span
                    className="fd-font-mono"
                    style={{
                      fontSize: 11,
                      color: group.tools.length > 0 ? "var(--status-local)" : "var(--text-muted)",
                    }}
                  >
                    {group.tools.length}/{group.plannedCount}
                  </span>
                </div>

                <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
                  {group.desc}
                </p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: "auto" }}>
                  {group.tools.length > 0 ? (
                    group.tools.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectTool(m.id)}
                        className="fd-focus-ring"
                        style={{
                          padding: "5px 10px",
                          borderRadius: "var(--radius-pill)",
                          border: "1px solid var(--border-subtle)",
                          background: "var(--bg-inset)",
                          color: "var(--text-primary)",
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: "pointer",
                        }}
                      >
                        {m.name[locale]}
                      </button>
                    ))
                  ) : (
                    <span
                      style={{
                        fontSize: 11,
                        padding: "4px 9px",
                        borderRadius: "var(--radius-pill)",
                        background: "var(--bg-inset)",
                        color: "var(--text-muted)",
                      }}
                    >
                      {t.badgeComingSoon}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
