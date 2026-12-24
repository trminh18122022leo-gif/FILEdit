/**
 * Security Guard (Rule 6):
 * - Real magic-bytes inspection (blocks extension spoofing & application/octet-stream bypass)
 * - Path traversal & Zip Slip prevention (blocks both `/` and `\`)
 */

export interface MagicDetectionResult {
  mime: string;
  confidence: "signature" | "text" | "unknown";
}

function startsWithBytes(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

function asciiSlice(bytes: Uint8Array, start: number, end: number): string {
  const slice = bytes.subarray(start, Math.min(end, bytes.length));
  let out = "";
  for (let i = 0; i < slice.length; i++) {
    out += String.fromCharCode(slice[i] ?? 0);
  }
  return out;
}

export function detectMagicBytes(bytes: Uint8Array): MagicDetectionResult {
  if (bytes.length === 0) {
    return { mime: "application/x-empty", confidence: "unknown" };
  }

  // PDF: %PDF-
  if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { mime: "application/pdf", confidence: "signature" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", confidence: "signature" };
  }
  // JPEG: FF D8 FF
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return { mime: "image/jpeg", confidence: "signature" };
  }
  // GIF: GIF87a / GIF89a
  if (startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return { mime: "image/gif", confidence: "signature" };
  }
  // WEBP: RIFF....WEBP
  if (
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    asciiSlice(bytes, 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", confidence: "signature" };
  }
  // TIFF: II*\0 or MM\0*
  if (
    startsWithBytes(bytes, [0x49, 0x49, 0x2a, 0x00]) ||
    startsWithBytes(bytes, [0x4d, 0x4d, 0x00, 0x2a])
  ) {
    return { mime: "image/tiff", confidence: "signature" };
  }
  // ZIP / OOXML / EPUB / XPS: PK\x03\x04
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    return { mime: "application/zip", confidence: "signature" };
  }
  // GZIP: 1F 8B
  if (startsWithBytes(bytes, [0x1f, 0x8b])) {
    return { mime: "application/gzip", confidence: "signature" };
  }
  // MP4 / MOV: ....ftyp
  if (asciiSlice(bytes, 4, 8) === "ftyp") {
    return { mime: "video/mp4", confidence: "signature" };
  }
  // WebM / Matroska: 1A 45 DF A3
  if (startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    return { mime: "video/webm", confidence: "signature" };
  }
  // MP3 / ID3
  if (startsWithBytes(bytes, [0x49, 0x44, 0x33])) {
    return { mime: "audio/mpeg", confidence: "signature" };
  }
  // WAV: RIFF....WAVE
  if (
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    asciiSlice(bytes, 8, 12) === "WAVE"
  ) {
    return { mime: "audio/wav", confidence: "signature" };
  }

  // Check UTF-8 text / SVG (disallow binary NUL bytes and control characters)
  const sampleLen = Math.min(bytes.length, 4096);
  let hasNul = false;
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) {
      hasNul = true;
      break;
    }
  }
  if (!hasNul) {
    const startOffset =
      bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
    const sample = bytes.subarray(startOffset, Math.min(bytes.length, startOffset + 4096));
    let decoded: string | null = null;
    try {
      decoded = new TextDecoder("utf-8", { fatal: true }).decode(sample);
    } catch {
      // Truncating mid-multibyte UTF-8 sequence at sampleLen? Retry trimming up to 3 bytes
      for (let trim = 1; trim <= 3 && sample.length > trim; trim++) {
        try {
          decoded = new TextDecoder("utf-8", { fatal: true }).decode(
            sample.subarray(0, sample.length - trim)
          );
          break;
        } catch {
          // continue
        }
      }
    }
    if (decoded !== null) {
      const head = decoded.trimStart().toLowerCase();
      if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) {
        return { mime: "image/svg+xml", confidence: "text" };
      }
      if (decoded.length > 0 && isPrintableUtf8Text(decoded)) {
        return { mime: "text/plain", confidence: "text" };
      }
    }
  }

  return { mime: "application/octet-stream", confidence: "unknown" };
}

function isPrintableUtf8Text(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    // Disallow C0 control chars except tab (9), LF (10), CR (13)
    if (code !== 9 && code !== 10 && code !== 13 && code < 32) {
      return false;
    }
  }
  return true;
}

export interface FileValidationResult {
  ok: boolean;
  detectedMime: string;
  error?: string;
}

export function validateFileInput(
  bytes: Uint8Array,
  acceptMimes: ReadonlyArray<string>,
  claimedMime?: string
): FileValidationResult {
  if (bytes.length === 0) {
    return {
      ok: false,
      detectedMime: "application/x-empty",
      error: "Tệp rỗng (0 byte). Vui lòng chọn tệp hợp lệ.",
    };
  }

  const detected = detectMagicBytes(bytes);

  // Explicitly block application/octet-stream bypasses unless caller accepts unknown binary
  if (detected.mime === "application/octet-stream") {
    return {
      ok: false,
      detectedMime: detected.mime,
      error: "Không xác thực được định dạng tệp qua magic bytes (từ chối application/octet-stream).",
    };
  }

  const normalizedAccept = acceptMimes.map((m) => m.toLowerCase());
  const matched = normalizedAccept.some((a) => {
    if (a.endsWith("/*")) {
      return detected.mime.startsWith(a.slice(0, -1));
    }
    // XPS/OXPS and OOXML containers share ZIP magic bytes (PK\x03\x04);
    // deep structural & Zip-Slip validation runs inside the plugin via fflate + assertSafePath.
    if (
      detected.mime === "application/zip" &&
      (a === "application/vnd.ms-xpsdocument" || a === "application/oxps")
    ) {
      return true;
    }
    // Markdown and CSV share UTF-8 text magic signature
    if (detected.mime === "text/plain" && (a === "text/markdown" || a === "text/csv")) {
      return true;
    }
    return a === detected.mime;
  });

  if (!matched) {
    const claimedInfo = claimedMime && claimedMime !== detected.mime ? ` (khai báo: ${claimedMime})` : "";
    return {
      ok: false,
      detectedMime: detected.mime,
      error: `Định dạng thực tế không khớp: phát hiện ${detected.mime}${claimedInfo}, cần ${acceptMimes.join(", ")}.`,
    };
  }

  return { ok: true, detectedMime: detected.mime };
}

/**
 * Normalize and validate an archive/output path to prevent Path Traversal and Zip Slip.
 * Blocks BOTH `/` and `\` separators as traversal vectors.
 */
export function assertSafePath(entryPath: string): string {
  if (!entryPath || entryPath.length > 512) {
    throw new Error("Invalid path length");
  }
  if (entryPath.includes("\0")) {
    throw new Error("NUL byte detected in path");
  }
  // Reject absolute paths (POSIX `/`, Windows drive `C:\` or `C:/`, UNC `\\server\share`)
  if (
    entryPath.startsWith("/") ||
    entryPath.startsWith("\\") ||
    /^[a-zA-Z]:/.test(entryPath)
  ) {
    throw new Error(`Absolute path is forbidden: ${entryPath}`);
  }

  // Normalize both slash styles before checking segments
  const normalized = entryPath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  const cleanSegments: string[] = [];

  for (const seg of segments) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      throw new Error(`Path traversal (Zip Slip) detected: ${entryPath}`);
    }
    if (seg.includes(":")) {
      throw new Error(`Forbidden drive/stream separator in segment: ${seg}`);
    }
    cleanSegments.push(seg);
  }

  if (cleanSegments.length === 0) {
    throw new Error("Resolved safe path is empty");
  }

  return cleanSegments.join("/");
}
