import { z } from "zod";

export type Runtime = "client" | "server" | "hybrid";
export type Tier = "free" | "pro";
export type ToolStatus = "alpha" | "beta" | "stable";
export type Category =
  | "organize"
  | "edit"
  | "security"
  | "optimize"
  | "convert"
  | "ocr"
  | "ai"
  | "media"
  | "sign"
  | "utility";

export type Locale = "vi" | "en";

export interface LocalizedText {
  vi: string;
  en: string;
}

export interface FileSpec {
  /** Allowed MIME types (always enforced together with magic-bytes inspection). */
  accept: string[];
  min: number;
  max: number;
  /** Default free batch limit (5 for batch-capable tools). */
  maxFreeBatch?: number;
  /** Above this byte size, suggest FILEdit Desktop or Server Fallback. */
  maxBytesClient?: number;
}

export interface ToolCapabilities {
  offline: boolean;
  sendsDataOffDevice: boolean;
  needsGpu?: boolean;
  estimatedMemoryMB?: number;
}

export interface ToolManifest {
  id: string;
  version: string;
  status: ToolStatus;
  tier: Tier;
  category: Category;
  name: LocalizedText;
  description: LocalizedText;
  /** Search keywords, including diacritic-free Vietnamese terms. */
  keywords: string[];
  inputs: FileSpec;
  runtime: Runtime;
  capabilities: ToolCapabilities;
  /** Competitor parity IDs: ilovepdf, pdf24, acrobat, convertio, readdle, pdfx */
  parity: string[];
}

export interface FileRef {
  id: string;
  name: string;
  mime: string;
  size: number;
  createdAt: number;
}

export interface FileStore {
  put(name: string, mime: string, bytes: Uint8Array): Promise<FileRef>;
  getBytes(ref: FileRef): Promise<Uint8Array>;
  delete(ref: FileRef): Promise<void>;
  list(): Promise<FileRef[]>;
  clear(): Promise<void>;
}

export interface ServerJobRequest {
  toolId: string;
  inputIds: string[];
  options: Record<string, unknown>;
}

export interface ServerJobResult {
  jobId: string;
  outputs: FileRef[];
}

export interface ServerClient {
  runJob(req: ServerJobRequest, signal: AbortSignal): Promise<ServerJobResult>;
  deleteJob(jobId: string): Promise<void>;
}

export interface ProgressEvent {
  percent: number;
  message?: string;
}

export interface RunContext {
  signal: AbortSignal;
  progress(p: ProgressEvent): void;
  /** Note: NEVER pass raw filenames or document contents to log(). */
  log(level: "info" | "warn" | "error", msg: string): void;
  files: FileStore;
  /** Only provided after explicit user consent for server/hybrid fallback. */
  runServer?: ServerClient;
  locale: Locale;
}

export interface ToolResult {
  outputs: FileRef[];
  summary?: LocalizedText;
  warnings?: string[];
  metadata?: Record<string, unknown>;
}

export interface PreviewResult {
  type: "image" | "text" | "pdf";
  mime: string;
  data: Uint8Array | string;
}

export type AnyZodSchema = z.ZodTypeAny;

export interface ToolDescriptor<O = unknown> {
  manifest: ToolManifest;
  options: AnyZodSchema;
  defaultOptions: O;
}

export interface ToolPlugin<O = unknown> extends ToolDescriptor<O> {
  run(ctx: RunContext, input: FileRef[], options: O): Promise<ToolResult>;
  preview?(ctx: RunContext, input: FileRef[], options: O): Promise<PreviewResult>;
}

const TOOL_ID_REGEX = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;
const SEMVER_REGEX = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const ALLOWED_PARITY = new Set([
  "ilovepdf",
  "pdf24",
  "acrobat",
  "convertio",
  "readdle",
  "pdfx",
]);

export const localizedTextSchema = z.object({
  vi: z.string().trim().min(1, "Vietnamese label is required"),
  en: z.string().trim().min(1, "English label is required"),
});

export const fileSpecSchema = z
  .object({
    accept: z.array(z.string().trim().min(1)),
    min: z.number().int().min(0),
    max: z.number().int().min(0),
    maxFreeBatch: z.number().int().min(1).optional(),
    maxBytesClient: z.number().int().positive().optional(),
  })
  .refine((spec) => spec.max >= spec.min, {
    message: "inputs.max must be greater than or equal to inputs.min",
    path: ["max"],
  })
  .refine((spec) => spec.max === 0 || spec.accept.length >= 1, {
    message: "At least one accepted MIME type is required when inputs.max > 0",
    path: ["accept"],
  });

export const toolCapabilitiesSchema = z.object({
  offline: z.boolean(),
  sendsDataOffDevice: z.boolean(),
  needsGpu: z.boolean().optional(),
  estimatedMemoryMB: z.number().positive().max(16384).optional(),
});

export const toolManifestSchema = z
  .object({
    id: z
      .string()
      .regex(TOOL_ID_REGEX, "Tool id must follow '<group>.<name>' lowercase format"),
    version: z
      .string()
      .regex(SEMVER_REGEX, "Tool version must be valid semver (e.g. 0.1.0)"),
    status: z.enum(["alpha", "beta", "stable"]),
    tier: z.enum(["free", "pro"]),
    category: z.enum([
      "organize",
      "edit",
      "security",
      "optimize",
      "convert",
      "ocr",
      "ai",
      "media",
      "sign",
      "utility",
    ]),
    name: localizedTextSchema,
    description: localizedTextSchema,
    keywords: z.array(z.string().trim().min(1)).min(1),
    inputs: fileSpecSchema,
    runtime: z.enum(["client", "server", "hybrid"]),
    capabilities: toolCapabilitiesSchema,
    parity: z
      .array(
        z.string().refine((p) => ALLOWED_PARITY.has(p), {
          message: "Parity entry must be one of: ilovepdf, pdf24, acrobat, convertio, readdle, pdfx",
        })
      )
      .min(1),
  })
  .superRefine((m, ctx) => {
    if (m.runtime === "client" && m.capabilities.sendsDataOffDevice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Client-only tool cannot declare sendsDataOffDevice: true",
        path: ["capabilities", "sendsDataOffDevice"],
      });
    }
    if (m.runtime === "server" && m.capabilities.offline) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Server-only tool cannot declare offline: true",
        path: ["capabilities", "offline"],
      });
    }
  });

export type ManifestValidationResult =
  | { ok: true; data: ToolManifest }
  | { ok: false; errors: string[] };

export function validateToolManifest(input: unknown): ManifestValidationResult {
  const parsed = toolManifestSchema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  return {
    ok: false,
    errors: parsed.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`),
  };
}

export function assertValidManifest(input: unknown): ToolManifest {
  const result = validateToolManifest(input);
  if (!result.ok) {
    throw new Error(`Invalid ToolManifest:\n- ${result.errors.join("\n- ")}`);
  }
  return result.data;
}

/**
 * UI descriptor generated from a plugin's Zod options schema
 * so packages/ui can auto-render tool option forms without modifying core (Rule 1).
 */
export interface OptionFieldDescriptor {
  key: string;
  label: string;
  kind: "text" | "password" | "number" | "boolean" | "select" | "textarea" | "color";
  description?: string;
  required: boolean;
  defaultValue?: unknown;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
}

function unwrapZodType(schema: z.ZodTypeAny): {
  inner: z.ZodTypeAny;
  optional: boolean;
  defaultValue?: unknown;
} {
  let current: z.ZodTypeAny = schema;
  let optional = false;
  let defaultValue: unknown = undefined;

  while (true) {
    if (current instanceof z.ZodDefault) {
      defaultValue = current._def.defaultValue();
      current = current._def.innerType;
      optional = true;
    } else if (current instanceof z.ZodOptional) {
      optional = true;
      current = current._def.innerType;
    } else if (current instanceof z.ZodNullable) {
      optional = true;
      current = current._def.innerType;
    } else if (current instanceof z.ZodEffects) {
      current = current._def.schema;
    } else {
      break;
    }
  }
  return { inner: current, optional, defaultValue };
}

function humanizeKey(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]/g, " ")
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

export function describeZodOptions(schema: z.ZodTypeAny): OptionFieldDescriptor[] {
  const { inner } = unwrapZodType(schema);
  if (!(inner instanceof z.ZodObject)) {
    return [];
  }

  const shape = inner.shape as Record<string, z.ZodTypeAny>;
  const fields: OptionFieldDescriptor[] = [];

  for (const [key, rawField] of Object.entries(shape)) {
    const rawDescription = rawField.description;
    const { inner: field, optional, defaultValue } = unwrapZodType(rawField);
    const description = rawDescription ?? field.description;
    const label = humanizeKey(key);

    if (field instanceof z.ZodBoolean) {
      fields.push({
        key,
        label,
        kind: "boolean",
        description,
        required: !optional,
        defaultValue: defaultValue ?? false,
      });
    } else if (field instanceof z.ZodEnum) {
      const vals = field._def.values as string[];
      fields.push({
        key,
        label,
        kind: "select",
        description,
        required: !optional,
        defaultValue: defaultValue ?? vals[0],
        options: vals.map((v) => ({ value: v, label: v })),
      });
    } else if (field instanceof z.ZodNumber) {
      let min: number | undefined;
      let max: number | undefined;
      for (const check of field._def.checks) {
        if (check.kind === "min") min = check.value;
        if (check.kind === "max") max = check.value;
      }
      fields.push({
        key,
        label,
        kind: "number",
        description,
        required: !optional,
        defaultValue,
        min,
        max,
      });
    } else if (field instanceof z.ZodString) {
      const isPassword = /password|secret|passcode/i.test(key);
      const isColor = /^(color|fgColor|bgColor|backgroundColor|accentColor|borderColor)$/i.test(key);
      const isTextarea =
        /content|body|bodyText|markdown|csvText|bookmarksSpec|textBlock/i.test(key) ||
        (description !== undefined && /\[multiline\]/i.test(description));
      const cleanDescription = description?.replace(/\s*\[multiline\]\s*/gi, " ").trim();
      fields.push({
        key,
        label,
        kind: isPassword ? "password" : isColor ? "color" : isTextarea ? "textarea" : "text",
        description: cleanDescription,
        required: !optional,
        defaultValue: defaultValue ?? "",
      });
    }
  }

  return fields;
}

export function defineToolDescriptor<O>(descriptor: ToolDescriptor<O>): ToolDescriptor<O> {
  assertValidManifest(descriptor.manifest);
  return descriptor;
}

export function defineTool<O>(plugin: ToolPlugin<O>): ToolPlugin<O> {
  assertValidManifest(plugin.manifest);
  return plugin;
}
