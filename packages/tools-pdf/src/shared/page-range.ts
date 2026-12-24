export const MM_TO_PT = 72 / 25.4;

export const PAPER_SIZES_PT: Record<string, { width: number; height: number }> = {
  A3: { width: 841.89, height: 1190.55 },
  A4: { width: 595.28, height: 841.89 },
  A5: { width: 419.53, height: 595.28 },
  Letter: { width: 612, height: 792 },
  Legal: { width: 612, height: 1008 },
  "4x6in": { width: 288, height: 432 },
};

export function checkAborted(signal: AbortSignal, msg = "Tác vụ đã bị hủy."): void {
  if (signal.aborted) {
    throw new DOMException(msg, "AbortError");
  }
}

/**
 * Parses a 1-based page range string like `"1-3, 5, 7-end"` into ordered 0-based indices.
 */
export function parsePageRange(spec: string, totalPages: number): number[] {
  const clean = spec.trim();
  if (!clean) {
    throw new Error("Vui lòng nhập khoảng trang (ví dụ: 1-3, 5).");
  }
  const indices: number[] = [];
  for (const rawPart of clean.split(",")) {
    const part = rawPart.trim().toLowerCase();
    if (!part) continue;
    const m = part.match(/^(\d+)\s*-\s*(\d+|end)$/);
    if (m) {
      const start = Number.parseInt(m[1]!, 10);
      const end = m[2] === "end" ? totalPages : Number.parseInt(m[2]!, 10);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages || start > end) {
        throw new Error(
          `Khoảng trang "${rawPart.trim()}" vượt quá giới hạn tài liệu (1–${totalPages}).`
        );
      }
      for (let p = start; p <= end; p++) indices.push(p - 1);
      continue;
    }
    if (/^\d+$/.test(part)) {
      const p = Number.parseInt(part, 10);
      if (p < 1 || p > totalPages) {
        throw new Error(`Số trang "${p}" vượt quá giới hạn tài liệu (1–${totalPages}).`);
      }
      indices.push(p - 1);
      continue;
    }
    throw new Error(`Định dạng khoảng trang không hợp lệ: "${rawPart.trim()}".`);
  }
  if (indices.length === 0) {
    throw new Error("Không có trang hợp lệ nào được chọn.");
  }
  return indices;
}

/**
 * Parses semicolon/comma-separated split groups like `"1-2; 3-4; 5"` or `"1-2, 3-4"`.
 */
export function parseSplitGroups(spec: string, totalPages: number): number[][] {
  const sep = spec.includes(";") ? ";" : ",";
  const parts = spec
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new Error("Vui lòng nhập các khoảng trang để tách (ví dụ: 1-2, 3-4).");
  }
  return parts.map((p) => parsePageRange(p, totalPages));
}

export function sanitizeBaseName(name: string): string {
  const stripped = name.replace(/\.[^.]+$/, "").trim();
  const safe = Array.from(stripped)
    .map((ch) => (ch.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(ch) ? "_" : ch))
    .join("");
  return safe || "document";
}
