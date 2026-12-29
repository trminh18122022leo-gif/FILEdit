import { validateFileInput } from "@filedit/core";
import { defineTool } from "@filedit/plugin-sdk";
import { checkAborted, extractPdfPagesText } from "@filedit/tools-pdf/shared";
import { redactSecurityPlugin } from "./redact";
import { detectPiiInText, type PiiFinding } from "./shared/pii-detector";
import {
  smartRedactOptionsSchema,
  smartRedactToolDescriptor,
  type SmartRedactOptions,
} from "./smart-redact.meta";

export { smartRedactOptionsSchema, type SmartRedactOptions } from "./smart-redact.meta";

export const smartRedactSecurityPlugin = defineTool<SmartRedactOptions>({
  manifest: smartRedactToolDescriptor.manifest,
  options: smartRedactOptionsSchema,
  defaultOptions: smartRedactToolDescriptor.defaultOptions,
  async run(ctx, input, rawOptions) {
    const opts = smartRedactOptionsSchema.parse(rawOptions);
    const file = input[0];
    if (!file) throw new Error("Cần cung cấp 1 tệp PDF.");
    const bytes = await ctx.files.getBytes(file);
    const check = validateFileInput(bytes, ["application/pdf"], file.mime);
    if (!check.ok) throw new Error(check.error ?? "Tệp PDF không hợp lệ.");
    checkAborted(ctx.signal);

    const pages = await extractPdfPagesText(bytes);
    const findings: Array<PiiFinding & { pageNumber: number }> = [];
    for (const pg of pages) {
      const hits = detectPiiInText(pg.text, opts.preset);
      for (const h of hits) {
        findings.push({ ...h, pageNumber: pg.pageNumber });
      }
    }

    if (opts.scanOnly || findings.length === 0) {
      const reportBytes = new TextEncoder().encode(
        JSON.stringify({ preset: opts.preset, totalFindings: findings.length, findings }, null, 2)
      );
      const ref = await ctx.files.put("smart_redact_scan.json", "application/json", reportBytes);
      return {
        outputs: [ref],
        summary: {
          vi: `Phát hiện ${findings.length} mục dữ liệu nhạy cảm (${opts.preset}).`,
          en: `Detected ${findings.length} sensitive PII item(s) (${opts.preset}).`,
        },
        metadata: {
          kind: "security.smart-redact",
          scanOnly: true,
          preset: opts.preset,
          findingCount: findings.length,
          findings,
        },
      };
    }

    const uniqueValues = Array.from(new Set(findings.map((f) => f.value)));
    const redacted = await redactSecurityPlugin.run(ctx, input, {
      keywords: uniqueValues.join("\n"),
      caseSensitive: false,
      rectsJson: "[]",
      freehandJson: "[]",
      rasterizeAffectedPages: true,
      scrubMetadata: opts.scrubMetadata,
      dpi: 150,
    });

    return {
      ...redacted,
      summary: {
        vi: `Smart Redact (${opts.preset}): phát hiện & bôi đen vĩnh viễn ${findings.length} mục nhạy cảm.`,
        en: `Smart Redact (${opts.preset}): detected and permanently redacted ${findings.length} PII item(s).`,
      },
      metadata: {
        ...(redacted.metadata ?? {}),
        kind: "security.smart-redact",
        preset: opts.preset,
        findingCount: findings.length,
        findings: findings.map(({ value: _omit, ...rest }) => rest),
      },
    };
  },
});
