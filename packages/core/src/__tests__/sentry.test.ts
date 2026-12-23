import { describe, expect, it } from "vitest";
import { redactSentryEvent, sanitizeSensitiveText } from "../sentry";

describe("safe sentry PII & path redaction", () => {
  it("redacts Windows path C:\\Users\\Admin\\Documents\\CCCD.pdf", () => {
    const raw = "Failed reading C:\\Users\\Admin\\Documents\\CCCD.pdf while parsing";
    const clean = sanitizeSensitiveText(raw);
    expect(clean).not.toContain("Admin");
    expect(clean).not.toContain("CCCD.pdf");
    expect(clean).toContain("[REDACTED_PATH]");
  });

  it("redacts macOS and Linux paths and standalone filenames", () => {
    expect(sanitizeSensitiveText("Error at /Users/alice/Desktop/passport.pdf")).toBe(
      "Error at [REDACTED_PATH]"
    );
    expect(sanitizeSensitiveText("Error at /home/bob/secrets/bank_statement.xlsx")).toBe(
      "Error at [REDACTED_PATH]"
    );
    expect(sanitizeSensitiveText("Uploaded SaoKe_2026.pdf failed")).toBe(
      "Uploaded [REDACTED_FILE].pdf failed"
    );
  });

  it("strips user object, headers, cookies, and sensitive extras from event", () => {
    const dirty = {
      user: { id: "u1", email: "user@example.com", ip_address: "1.2.3.4" },
      message: "Cannot open C:\\Users\\Admin\\Documents\\CCCD.pdf",
      request: {
        url: "https://app.filedit.test/open?file=CCCD.pdf",
        headers: { authorization: "Bearer secret" },
        cookies: { session: "abc" },
      },
      exception: {
        values: [
          {
            value: "Read error on C:\\Users\\Admin\\Documents\\CCCD.pdf",
            stacktrace: {
              frames: [
                {
                  filename: "C:\\Users\\Admin\\Documents\\CCCD.pdf",
                  abs_path: "C:\\FILEdit\\apps\\web\\src\\main.tsx",
                },
              ],
            },
          },
        ],
      },
      extra: {
        password: "MySuperSecretPassword",
        fileHint: "hop-dong-thue-nha.pdf",
      },
    };

    const clean = redactSentryEvent(dirty);
    expect(clean.user).toBeUndefined();
    expect(clean.request?.headers).toBeUndefined();
    expect(clean.request?.cookies).toBeUndefined();
    const serialized = JSON.stringify(clean);
    expect(serialized).not.toContain("user@example.com");
    expect(serialized).not.toContain("1.2.3.4");
    expect(serialized).not.toContain("CCCD.pdf");
    expect(serialized).not.toContain("MySuperSecretPassword");
    expect(serialized).not.toContain("hop-dong-thue-nha.pdf");
    expect(serialized).toContain("[REDACTED_PATH]");
    expect(serialized).toContain("[REDACTED_FILE].pdf");
  });
});
