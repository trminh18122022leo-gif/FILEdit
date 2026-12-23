import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  GripVertical,
  Play,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import type { AccessDecision } from "@filedit/core";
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
  accessDecision?: AccessDecision;
  files: File[];
  onFilesChange: (next: File[]) => void;
  running: boolean;
  error: string | null;
  outputs: FileRef[];
  summaryText: string | null;
  nextTools: ToolManifest[];
  onBack: () => void;
  onRun: (options: Record<string, unknown>) => void;
  onDownload: (ref: FileRef) => void;
  onContinue: (toolId: string, refs: FileRef[]) => void;
}

export function ToolWorkspace({
  manifest,
  optionsSchema,
  defaultOptions,
  accessDecision,
  files,
  onFilesChange,
  running,
  error,
  outputs,
  summaryText,
  nextTools,
  onBack,
  onRun,
  onDownload,
  onContinue,
}: ToolWorkspaceProps) {
  const { locale, t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [options, setOptions] = useState<Record<string, unknown>>(() => ({ ...defaultOptions }));
  const [dragIdx, setDragIdx] = useState<number | null>(null);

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
          gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 1fr)",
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
              {t.selectedFiles} ({files.length}/{manifest.inputs.max})
            </h2>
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
              {manifest.inputs.min > 1
                ? locale === "vi"
                  ? `Chọn tối thiểu ${manifest.inputs.min} tệp PDF (có thể kéo-thả đổi thứ tự).`
                  : `Select at least ${manifest.inputs.min} PDF files (drag to reorder).`
                : locale === "vi"
                  ? "Chọn 1 tệp PDF để bắt đầu."
                  : "Select 1 PDF file to start."}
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
                  <button
                    key={out.id}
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
                ))}
              </div>

              <ContinueWithBar
                nextTools={nextTools}
                onContinue={(toolId) => onContinue(toolId, outputs)}
              />
            </div>
          )}
        </section>

        {/* Auto-Generated Zod Options Form */}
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
      </div>
    </div>
  );
}
