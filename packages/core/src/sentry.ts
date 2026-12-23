import * as Sentry from "@sentry/browser";

const WINDOWS_PATH_REGEX = /(?:[a-zA-Z]:\\|\\\\)[^\s"'`<>|?*()[\]{}]+/g;
const UNIX_PATH_REGEX = /(?:^|[\s"'`(=:])(\/(?:Users|home|var|tmp|opt|etc|mnt|private|root)\/[^\s"'`<>|?*()[\]{}]+)/g;
const STANDALONE_FILE_REGEX =
  /\b[A-Za-z0-9_\-.À-ỹ]+\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|webp|tiff?|gif|svg|mp4|mov|mkv|mp3|wav|p12|pfx|key|pem|zip|7z|rar|txt|csv|json|xml)\b/gi;

export function sanitizeSensitiveText(input: string): string {
  if (!input) return input;
  let out = input.replace(WINDOWS_PATH_REGEX, "[REDACTED_PATH]");
  out = out.replace(UNIX_PATH_REGEX, (full, p: string) => full.replace(p, "[REDACTED_PATH]"));
  out = out.replace(STANDALONE_FILE_REGEX, (_match, ext: string) => `[REDACTED_FILE].${ext.toLowerCase()}`);
  return out;
}

function sanitizeUnknown(val: unknown): unknown {
  if (typeof val === "string") return sanitizeSensitiveText(val);
  if (Array.isArray(val)) return val.map(sanitizeUnknown);
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (/^(user|email|ip|cookie|authorization|password|passcode|token|secret)$/i.test(k)) {
        continue;
      }
      out[k] = sanitizeUnknown(v);
    }
    return out;
  }
  return val;
}

export interface RedactableEvent {
  user?: unknown;
  message?: string;
  request?: {
    url?: string;
    headers?: Record<string, string>;
    cookies?: unknown;
    data?: unknown;
  };
  exception?: {
    values?: Array<{
      value?: string;
      stacktrace?: {
        frames?: Array<{ filename?: string; abs_path?: string }>;
      };
    }>;
  };
  breadcrumbs?: Array<{ message?: string; data?: Record<string, unknown> }>;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
}

/**
 * Scrub all PII, system file paths, and document names before transmitting any Sentry event.
 */
export function redactSentryEvent<T extends RedactableEvent>(event: T): T {
  const cloned: T = { ...event };
  delete cloned.user;

  if (typeof cloned.message === "string") {
    cloned.message = sanitizeSensitiveText(cloned.message);
  }

  if (cloned.request) {
    cloned.request = {
      ...cloned.request,
      url: cloned.request.url ? sanitizeSensitiveText(cloned.request.url) : undefined,
      headers: undefined,
      cookies: undefined,
      data: undefined,
    };
  }

  if (cloned.exception?.values) {
    cloned.exception = {
      ...cloned.exception,
      values: cloned.exception.values.map((ex) => ({
        ...ex,
        value: ex.value ? sanitizeSensitiveText(ex.value) : ex.value,
        stacktrace: ex.stacktrace
          ? {
              ...ex.stacktrace,
              frames: ex.stacktrace.frames?.map((f) => ({
                ...f,
                filename: f.filename ? sanitizeSensitiveText(f.filename) : f.filename,
                abs_path: f.abs_path ? sanitizeSensitiveText(f.abs_path) : f.abs_path,
              })),
            }
          : ex.stacktrace,
      })),
    };
  }

  if (cloned.breadcrumbs) {
    cloned.breadcrumbs = cloned.breadcrumbs.map((b) => ({
      ...b,
      message: b.message ? sanitizeSensitiveText(b.message) : b.message,
      data: b.data ? (sanitizeUnknown(b.data) as Record<string, unknown>) : b.data,
    }));
  }

  if (cloned.extra) {
    cloned.extra = sanitizeUnknown(cloned.extra) as Record<string, unknown>;
  }

  if (cloned.contexts) {
    cloned.contexts = sanitizeUnknown(cloned.contexts) as Record<string, unknown>;
  }

  return cloned;
}

export interface SafeSentryOptions {
  dsn?: string;
  environment?: string;
  release?: string;
}

export function initSafeSentry(options: SafeSentryOptions): boolean {
  if (!options.dsn) {
    return false;
  }

  Sentry.init({
    dsn: options.dsn,
    environment: options.environment ?? "production",
    release: options.release,
    sendDefaultPii: false,
    beforeSend(event) {
      return redactSentryEvent(event as unknown as RedactableEvent) as unknown as typeof event;
    },
    beforeBreadcrumb(breadcrumb) {
      return {
        ...breadcrumb,
        message: breadcrumb.message ? sanitizeSensitiveText(breadcrumb.message) : breadcrumb.message,
        data: breadcrumb.data ? (sanitizeUnknown(breadcrumb.data) as Record<string, unknown>) : undefined,
      };
    },
  });

  return true;
}
