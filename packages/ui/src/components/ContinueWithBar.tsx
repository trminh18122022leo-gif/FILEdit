import React from "react";
import { ArrowRight } from "lucide-react";
import { useI18n } from "@filedit/i18n";
import type { ToolManifest } from "@filedit/plugin-sdk";

export interface ContinueWithBarProps {
  nextTools: ToolManifest[];
  onContinue: (toolId: string) => void;
}

export function ContinueWithBar({ nextTools, onContinue }: ContinueWithBarProps) {
  const { locale, t } = useI18n();
  if (nextTools.length === 0) return null;

  return (
    <div
      data-testid="continue-with-bar"
      style={{
        marginTop: 18,
        padding: "14px 16px",
        borderRadius: "var(--radius-md)",
        background: "var(--bg-inset)",
        border: "1px solid var(--border-subtle)",
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 10,
      }}
    >
      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>
        {t.continueWith}
      </span>
      {nextTools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          data-testid={`continue-to-${tool.id}`}
          onClick={() => onContinue(tool.id)}
          className="fd-focus-ring"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "7px 12px",
            borderRadius: "var(--radius-pill)",
            border: "1px solid var(--border-strong)",
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
            transition: "all var(--dur-fast) var(--ease-apple)",
          }}
        >
          <span>{tool.name[locale]}</span>
          <ArrowRight size={13} strokeWidth={1.75} color="var(--accent)" />
        </button>
      ))}
    </div>
  );
}
