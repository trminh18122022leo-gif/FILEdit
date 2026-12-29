import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Download,
  GripVertical,
  Play,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { stripSensitiveOptions, type AccessDecision, type ToolPreset } from "@filedit/core";
import { useI18n } from "@filedit/i18n";
import {
  describeZodOptions,
  type AnyZodSchema,
  type FileRef,
  type OptionFieldDescriptor,
  type ToolManifest,
} from "@filedit/plugin-sdk";
import { ContinueWithBar } from "./ContinueWithBar";

export interface ToolWorkspaceProps {
  manifest: ToolManifest;
  optionsSchema: AnyZodSchema;
  defaultOptions: Record<string, unknown>;
  savedDefaultPreset?: ToolPreset;
  namedPresets?: ToolPreset[];
  canUseAdvancedPresets?: boolean;
  accessDecision?: AccessDecision;
  files: File[];
  onFilesChange: (next: File[]) => void;
  running: boolean;
  error: string | null;
  outputs: FileRef[];
  summaryText: string | null;
  outputMetadata?: Record<string, unknown>;
  warnings?: string[];
  nextTools: ToolManifest[];
  onBack: () => void;
  onRun: (options: Record<string, unknown>) => void;
  onDownload: (ref: FileRef) => void;
  onCopyToClipboard?: (ref: FileRef) => Promise<void>;
  onSaveDefaultPreset?: (options: Record<string, unknown>) => void;
  onResetDefaultPreset?: () => void;
  onOpenPricing?: () => void;
  onContinue: (toolId: string, refs: FileRef[]) => void;
  hideOptionsForm?: boolean;
}

export function ToolWorkspace({
  manifest,
  optionsSchema,
  defaultOptions,
  savedDefaultPreset,
  namedPresets = [],
  canUseAdvancedPresets = false,
  accessDecision,
  files,
  onFilesChange,
  running,
  error,
  outputs,
  summaryText,
  outputMetadata,
  warnings = [],
  nextTools,
  onBack,
  onRun,
  onDownload,
  onCopyToClipboard,
  onSaveDefaultPreset,
  onResetDefaultPreset,
  onOpenPricing,
  onContinue,
  hideOptionsForm = false,
}: ToolWorkspaceProps) {
  const { locale, t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [presetToast, setPresetToast] = useState<string | null>(null);
  const [options, setOptions] = useState<Record<string, unknown>>(() => ({
    ...defaultOptions,
    ...(savedDefaultPreset?.options ?? {}),
  }));
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && outputs.length > 0) {
        e.preventDefault();
        onDownload(outputs[0]!);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [outputs, onDownload]);

  const fields = useMemo<OptionFieldDescriptor[]>(
    () => describeZodOptions(optionsSchema),
    [optionsSchema]
  );

  const reorder = (from: number, to: number) => {
    if (to < 0 || to >= files.length || from === to) return;
    const next = [...files];
    const [moved] = next.splice(from, 1);
    if (moved) {
      next.splice(to, 0, moved);
      onFilesChange(next);
    }
  };

  const addFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const incoming = Array.from(list);
    if (manifest.inputs.max === 1) {
      onFilesChange([incoming[0]!]);
    } else {
      onFilesChange([...files, ...incoming].slice(0, manifest.inputs.max));
    }
  };

  const blockedByLicense = accessDecision !== undefined && !accessDecision.allowed;
  const canRun = files.length >= manifest.inputs.min && !running && !blockedByLicense;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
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
          <span>{t.backHome}</span>
        </button>

        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            fontSize: 11,
            fontWeight: 600,
            padding: "4px 10px",
            borderRadius: "var(--radius-pill)",
            background: "var(--status-local-bg)",
            color: "var(--status-local)",
            border: "1px solid var(--status-local-border)",
          }}
        >
          <ShieldCheck size={13} strokeWidth={1.75} />
          <span>{t.badgeLocal}</span>
        </span>

        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            padding: "4px 9px",
            borderRadius: "var(--radius-pill)",
            background: manifest.tier === "pro" ? "var(--accent-soft)" : "var(--bg-inset)",
            color: manifest.tier === "pro" ? "var(--accent)" : "var(--text-secondary)",
          }}
        >
          {manifest.tier === "pro" ? t.badgePro : t.badgeFree}
        </span>
      </div>

      <div>
        <h1
          className="fd-font-display"
          style={{ fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}
        >
          {manifest.name[locale]}
        </h1>
        <p style={{ margin: "6px 0 0", color: "var(--text-secondary)", fontSize: 14 }}>
          {manifest.description[locale]}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: hideOptionsForm ? "1fr" : "minmax(0, 1.35fr) minmax(0, 1fr)",
          gap: 18,
          alignItems: "start",
        }}
      >
        {/* File List + Drag-and-Drop Reorder */}
        <section className="fd-surface" style={{ padding: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>
              {manifest.inputs.max === 0
                ? locale === "vi"
                  ? "Không cần tải tệp đầu vào"
                  : "No input files required"
                : `${t.selectedFiles} (${files.length}/${manifest.inputs.max})`}
            </h2>
            {manifest.inputs.max > 0 && (
              <>
                <input
                  ref={inputRef}
                  type="file"
                  data-testid="tool-file-input"
                  multiple={manifest.inputs.max > 1}
                  accept={manifest.inputs.accept.join(",")}
                  style={{ display: "none" }}
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.currentTarget.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="fd-focus-ring"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "7px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg-inset)",
                    color: "var(--text-primary)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Upload size={14} strokeWidth={1.75} />
                  <span>{t.addMoreFiles}</span>
                </button>
              </>
            )}
          </div>

          {files.length === 0 ? (
            <div
              style={{
                padding: "32px 16px",
                textAlign: "center",
                border: "1.5px dashed var(--border-strong)",
                borderRadius: "var(--radius-sm)",
                color: "var(--text-muted)",
                fontSize: 13,
              }}
            >
              {manifest.inputs.max === 0
                ? locale === "vi"
                  ? "Công cụ tạo mới trực tiếp — cấu hình tùy chọn bên phải rồi bấm Bắt đầu xử lý."
                  : "Generator tool — configure options on the right and click Run."
                : manifest.inputs.min === 0
                  ? locale === "vi"
                    ? "Tệp đầu vào là tùy chọn — có thể bỏ qua hoặc chọn thêm tệp."
                    : "Input file is optional — run directly or attach a file."
                  : manifest.inputs.min > 1
                    ? locale === "vi"
                      ? `Chọn tối thiểu ${manifest.inputs.min} tệp (có thể kéo-thả đổi thứ tự).`
                      : `Select at least ${manifest.inputs.min} files (drag to reorder).`
                    : locale === "vi"
                      ? "Chọn 1 tệp phù hợp để bắt đầu."
                      : "Select 1 matching file to start."}
            </div>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
              {files.map((file, idx) => (
                <li
                  key={`${file.name}-${idx}`}
                  draggable={files.length > 1}
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null) reorder(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--bg-inset)",
                    border: "1px solid var(--border-subtle)",
                    cursor: files.length > 1 ? "grab" : "default",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    {files.length > 1 && (
                      <GripVertical size={15} strokeWidth={1.75} color="var(--text-muted)" />
                    )}
                    <span className="fd-font-mono" style={{ fontSize: 12, color: "var(--accent)" }}>
                      {idx + 1}.
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 500,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {file.name}
                    </span>
                    <span className="fd-font-mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {(file.size / 1024).toFixed(1)} KB
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                    {files.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label={t.moveUp}
                          disabled={idx === 0}
                          onClick={() => reorder(idx, idx - 1)}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "var(--text-secondary)",
                            cursor: idx === 0 ? "not-allowed" : "pointer",
                            opacity: idx === 0 ? 0.35 : 1,
                            padding: 4,
                          }}
                        >
                          <ArrowUp size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          aria-label={t.moveDown}
                          disabled={idx === files.length - 1}
                          onClick={() => reorder(idx, idx + 1)}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "var(--text-secondary)",
                            cursor: idx === files.length - 1 ? "not-allowed" : "pointer",
                            opacity: idx === files.length - 1 ? 0.35 : 1,
                            padding: 4,
                          }}
                        >
                          <ArrowDown size={14} strokeWidth={1.75} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={t.removeFile}
                      onClick={() => onFilesChange(files.filter((_, i) => i !== idx))}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "var(--danger)",
                        cursor: "pointer",
                        padding: 4,
                      }}
                    >
                      <Trash2 size={14} strokeWidth={1.75} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {error && (
            <div
              role="alert"
              data-testid="tool-error"
              style={{
                marginTop: 14,
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                background: "var(--danger-bg)",
                color: "var(--danger)",
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                fontSize: 13,
              }}
            >
              <AlertCircle size={16} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {outputs.length > 0 && (
            <div
              data-testid="tool-output-panel"
              style={{
                marginTop: 16,
                padding: 14,
                borderRadius: "var(--radius-sm)",
                background: "var(--status-local-bg)",
                border: "1px solid var(--status-local-border)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: "var(--status-local)",
                  fontWeight: 600,
                  fontSize: 14,
                  marginBottom: 8,
                }}
              >
                <CheckCircle2 size={16} strokeWidth={1.75} />
                <span>{summaryText || t.outputReady}</span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {outputs.map((out) => (
                  <React.Fragment key={out.id}>
                    <button
                      type="button"
                      data-testid="download-output-button"
                      onClick={() => onDownload(out)}
                      className="fd-focus-ring"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 7,
                        padding: "8px 14px",
                        borderRadius: "var(--radius-pill)",
                        border: "none",
                        background: "var(--status-local)",
                        color: "var(--text-on-accent)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <Download size={14} strokeWidth={1.75} />
                      <span>
                        {t.downloadFile}: {out.name} ({(out.size / 1024).toFixed(1)} KB)
                      </span>
                    </button>
                    {onCopyToClipboard && (
                      <button
                        type="button"
                        data-testid="copy-clipboard-button"
                        onClick={() => void onCopyToClipboard(out)}
                        className="fd-focus-ring"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "8px 12px",
                          borderRadius: "var(--radius-pill)",
                          border: "1px solid var(--border-strong)",
                          background: "var(--bg-surface)",
                          color: "var(--text-primary)",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Copy size={13} strokeWidth={1.75} />
                        <span>{t.copyClipboard}</span>
                      </button>
                    )}
                  </React.Fragment>
                ))}
              </div>

              {warnings.length > 0 && (
                <div style={{ marginTop: 10, fontSize: 12, color: "var(--status-server)" }}>
                  {warnings.map((w, i) => (
                    <div key={i}>• {w}</div>
                  ))}
                </div>
              )}

              {outputMetadata?.kind === "password-gen" && Array.isArray(outputMetadata.passwords) && (
                <div style={{ marginTop: 12, display: "grid", gap: 6 }}>
                  {(outputMetadata.passwords as string[]).map((pw, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "6px 10px",
                        borderRadius: "var(--radius-sm)",
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-subtle)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                      }}
                    >
                      <span>{pw}</span>
                      <button
                        type="button"
                        onClick={() => void navigator.clipboard?.writeText(pw)}
                        style={{ border: "none", background: "transparent", color: "var(--accent)", cursor: "pointer", fontSize: 11, fontWeight: 600 }}
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {outputMetadata?.kind === "print-wizard" && Array.isArray(outputMetadata.steps) && (
                <ol style={{ margin: "12px 0 0", paddingLeft: 18, fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                  {(outputMetadata.steps as string[]).map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              )}

              {outputMetadata?.kind === "search-multi" && Array.isArray(outputMetadata.matches) && (
                <div style={{ marginTop: 12, display: "grid", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                  {(
                    outputMetadata.matches as Array<{
                      fileName: string;
                      pageNumber: number;
                      matchCount: number;
                      snippet: string;
                    }>
                  ).map((hit, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: "8px 10px",
                        borderRadius: "var(--radius-sm)",
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-subtle)",
                        fontSize: 12,
                      }}
                    >
                      <div style={{ fontWeight: 600, color: "var(--accent)" }}>
                        {hit.fileName} — Trang {hit.pageNumber} ({hit.matchCount} lần)
                      </div>
                      <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>{hit.snippet}</div>
                    </div>
                  ))}
                </div>
              )}

              <ContinueWithBar
                nextTools={nextTools}
                onContinue={(toolId) => onContinue(toolId, outputs)}
              />
            </div>
          )}
        </section>

        {/* Auto-Generated Zod Options Form (hidden when tool provides a dedicated visual editor — P2-P2-02) */}
        {!hideOptionsForm && (
        <section className="fd-surface" style={{ padding: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, margin: "0 0 14px" }}>
            {t.optionsHeading}
          </h2>

          {fields.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 16px" }}>
              {locale === "vi"
                ? "Không cần cấu hình thêm — tệp sẽ được xử lý theo đúng thứ tự danh sách bên trái."
                : "No extra options required — files are processed in the listed order."}
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
              {fields.map((field) => {
                const value = options[field.key];
                const labelText = field.description || field.label;

                if (field.kind === "boolean") {
                  return (
                    <label
                      key={field.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) =>
                          setOptions((prev) => ({ ...prev, [field.key]: e.target.checked }))
                        }
                        style={{ accentColor: "var(--accent)", width: 16, height: 16 }}
                      />
                      <span>{labelText}</span>
                    </label>
                  );
                }

                if (field.kind === "select") {
                  return (
                    <label
                      key={field.key}
                      style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}
                    >
                      <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
                        {labelText}
                      </span>
                      <select
                        data-testid={`opt-${field.key}`}
                        value={String(value ?? field.defaultValue ?? "")}
                        onChange={(e) =>
                          setOptions((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="fd-focus-ring"
                        style={{
                          padding: "8px 10px",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--border-strong)",
                          background: "var(--bg-inset)",
                          color: "var(--text-primary)",
                          fontFamily: "var(--font-sans)",
                          fontSize: 13,
                        }}
                      >
                        {field.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                }

                if (field.kind === "textarea") {
                  return (
                    <label
                      key={field.key}
                      style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}
                    >
                      <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
                        {labelText}
                      </span>
                      <textarea
                        data-testid={`opt-${field.key}`}
                        rows={4}
                        value={String(value ?? "")}
                        onChange={(e) =>
                          setOptions((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="fd-focus-ring"
                        style={{
                          padding: "8px 10px",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--border-strong)",
                          background: "var(--bg-inset)",
                          color: "var(--text-primary)",
                          fontFamily: "var(--font-sans)",
                          fontSize: 13,
                          resize: "vertical",
                        }}
                      />
                    </label>
                  );
                }

                if (field.kind === "color") {
                  return (
                    <label
                      key={field.key}
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontSize: 13 }}
                    >
                      <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
                        {labelText}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="color"
                          data-testid={`opt-${field.key}`}
                          value={String(value ?? "#D97757")}
                          onChange={(e) =>
                            setOptions((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          style={{ width: 34, height: 28, border: "none", background: "transparent", cursor: "pointer" }}
                        />
                        <span className="fd-font-mono" style={{ fontSize: 12 }}>
                          {String(value ?? "")}
                        </span>
                      </div>
                    </label>
                  );
                }

                return (
                  <label
                    key={field.key}
                    style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}
                  >
                    <span style={{ fontWeight: 500, color: "var(--text-secondary)" }}>
                      {labelText}
                    </span>
                    <input
                      data-testid={`opt-${field.key}`}
                      type={field.kind === "password" ? "password" : field.kind === "number" ? "number" : "text"}
                      step={field.kind === "number" ? "any" : undefined}
                      value={String(value ?? "")}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          [field.key]:
                            field.kind === "number" ? Number(e.target.value) : e.target.value,
                        }))
                      }
                      className="fd-focus-ring"
                      style={{
                        padding: "8px 10px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-strong)",
                        background: "var(--bg-inset)",
                        color: "var(--text-primary)",
                        fontFamily:
                          field.kind === "password" ? "var(--font-mono)" : "var(--font-sans)",
                        fontSize: 13,
                      }}
                    />
                  </label>
                );
              })}
            </div>
          )}

          {/* Interactive draw signature pad specifically for sign.simple */}
          {manifest.id === "sign.simple" && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 6 }}>
                {locale === "vi" ? "Vẽ chữ ký tay trực tiếp (tùy chọn)" : "Draw signature pad (optional)"}
              </div>
              <canvas
                ref={sigCanvasRef}
                width={320}
                height={100}
                style={{
                  width: "100%",
                  height: 100,
                  borderRadius: "var(--radius-sm)",
                  border: "1px dashed var(--border-strong)",
                  background: "var(--bg-canvas)",
                  touchAction: "none",
                  cursor: "crosshair",
                }}
                onPointerDown={(e) => {
                  const ctx = sigCanvasRef.current?.getContext("2d");
                  if (!ctx || !sigCanvasRef.current) return;
                  const rect = sigCanvasRef.current.getBoundingClientRect();
                  ctx.strokeStyle = "#183080";
                  ctx.lineWidth = 2.5;
                  ctx.lineCap = "round";
                  ctx.beginPath();
                  ctx.moveTo(
                    ((e.clientX - rect.left) / rect.width) * sigCanvasRef.current.width,
                    ((e.clientY - rect.top) / rect.height) * sigCanvasRef.current.height
                  );
                  setDrawing(true);
                }}
                onPointerMove={(e) => {
                  if (!drawing || !sigCanvasRef.current) return;
                  const ctx = sigCanvasRef.current.getContext("2d");
                  if (!ctx) return;
                  const rect = sigCanvasRef.current.getBoundingClientRect();
                  ctx.lineTo(
                    ((e.clientX - rect.left) / rect.width) * sigCanvasRef.current.width,
                    ((e.clientY - rect.top) / rect.height) * sigCanvasRef.current.height
                  );
                  ctx.stroke();
                }}
                onPointerUp={() => {
                  setDrawing(false);
                  const url = sigCanvasRef.current?.toDataURL("image/png") ?? "";
                  setOptions((prev) => ({ ...prev, signatureDataUrl: url }));
                }}
                onPointerLeave={() => setDrawing(false)}
              />
              <button
                type="button"
                onClick={() => {
                  const c = sigCanvasRef.current;
                  c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
                  setOptions((prev) => ({ ...prev, signatureDataUrl: "" }));
                }}
                style={{
                  marginTop: 6,
                  fontSize: 11,
                  padding: "4px 9px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-inset)",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                }}
              >
                {locale === "vi" ? "Xóa nét vẽ" : "Clear drawing"}
              </button>
            </div>
          )}

          {/* Preset Bar (Default = Free, Advanced Named = PRO badge upfront — Rule 10) */}
          {(onSaveDefaultPreset || namedPresets.length >= 0) && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 6,
                marginBottom: 14,
                paddingTop: 10,
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              {onSaveDefaultPreset && (
                <button
                  type="button"
                  data-testid="save-default-preset-button"
                  onClick={() => {
                    const passwordKeys = new Set(
                      fields.filter((f) => f.kind === "password").map((f) => f.key)
                    );
                    const { sanitized } = stripSensitiveOptions(options, passwordKeys);
                    onSaveDefaultPreset(sanitized);
                    setPresetToast(t.presetSaved);
                    setTimeout(() => setPresetToast(null), 2200);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "5px 9px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-inset)",
                    color: "var(--text-primary)",
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Save size={12} strokeWidth={1.75} />
                  <span>{t.presetSaveDefault}</span>
                </button>
              )}
              {savedDefaultPreset && onResetDefaultPreset && (
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaultPreset();
                    setOptions({ ...defaultOptions });
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "5px 9px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-subtle)",
                    background: "transparent",
                    color: "var(--text-secondary)",
                    fontSize: 11,
                    cursor: "pointer",
                  }}
                >
                  <RotateCcw size={12} strokeWidth={1.75} />
                  <span>{t.presetResetDefault}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => !canUseAdvancedPresets && onOpenPricing?.()}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "5px 9px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--accent-ring)",
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <BookmarkPlus size={12} strokeWidth={1.75} />
                <span>{t.presetAdvancedPro}</span>
                {!canUseAdvancedPresets && <strong style={{ fontSize: 10 }}>PRO</strong>}
              </button>
              {presetToast && (
                <span style={{ fontSize: 11, color: "var(--status-local)", fontWeight: 500 }}>
                  {presetToast}
                </span>
              )}
            </div>
          )}

          {blockedByLicense && (
            <div
              role="note"
              data-testid="license-gate-banner"
              style={{
                marginBottom: 14,
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                background: "var(--accent-soft)",
                border: "1px solid var(--accent-ring)",
                color: "var(--text-primary)",
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              <strong style={{ color: "var(--accent)", marginRight: 6 }}>{t.badgePro}</strong>
              <span>
                {accessDecision.reason === "batch_limit_exceeded"
                  ? t.freeBatchLimitNotice.replace("{limit}", String(accessDecision.limit ?? 5))
                  : t.proRequiredNotice}
              </span>
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  style={{
                    marginLeft: 8,
                    border: "none",
                    background: "transparent",
                    color: "var(--accent)",
                    fontWeight: 700,
                    textDecoration: "underline",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  {locale === "vi" ? "Xem bảng giá" : "View pricing"}
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={!canRun}
            data-testid="run-tool-button"
            onClick={() => onRun(options)}
            className="fd-focus-ring"
            style={{
              width: "100%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "11px 16px",
              borderRadius: "var(--radius-pill)",
              border: "none",
              background: canRun ? "var(--accent)" : "var(--bg-inset)",
              color: canRun ? "var(--text-on-accent)" : "var(--text-muted)",
              fontSize: 14,
              fontWeight: 600,
              cursor: canRun ? "pointer" : "not-allowed",
              transition: "background var(--dur-fast) var(--ease-apple)",
            }}
          >
            <Play size={15} strokeWidth={1.75} />
            <span>{running ? t.processing : t.runTool}</span>
          </button>
        </section>
        )}
      </div>
    </div>
  );
}
