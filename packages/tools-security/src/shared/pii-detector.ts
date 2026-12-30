export type PiiCategory =
  | "cccd"
  | "bank_account"
  | "vn_phone"
  | "vn_tax_id"
  | "dob"
  | "vn_address"
  | "ssn"
  | "credit_card"
  | "iban"
  | "email"
  | "intl_phone";

export interface PiiFinding {
  category: PiiCategory;
  value: string;
  masked: string;
  startIndex: number;
  endIndex: number;
  confidence: number;
  region: "vn" | "intl";
}

export type PiiPreset = "all" | "kyc-vn" | "vietnam" | "international" | "custom";

export function isValidLuhn(rawDigits: string): boolean {
  const digits = rawDigits.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function isValidIban(raw: string): boolean {
  const clean = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(clean)) return false;
  const rearranged = clean.slice(4) + clean.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged.charCodeAt(i);
    const val = ch >= 65 && ch <= 90 ? String(ch - 55) : rearranged[i]!;
    for (let j = 0; j < val.length; j++) {
      remainder = (remainder * 10 + Number(val[j])) % 97;
    }
  }
  return remainder === 1;
}

function maskValue(value: string): string {
  if (value.length <= 4) return "*".repeat(value.length);
  return `${value.slice(0, 2)}${"*".repeat(Math.max(2, value.length - 4))}${value.slice(-2)}`;
}

const PRESET_CATEGORIES: Record<Exclude<PiiPreset, "custom">, Set<PiiCategory>> = {
  all: new Set([
    "cccd",
    "bank_account",
    "vn_phone",
    "vn_tax_id",
    "dob",
    "vn_address",
    "ssn",
    "credit_card",
    "iban",
    "email",
    "intl_phone",
  ]),
  "kyc-vn": new Set(["cccd", "bank_account", "vn_phone", "vn_tax_id", "dob", "vn_address", "email"]),
  vietnam: new Set(["cccd", "bank_account", "vn_phone", "vn_tax_id", "dob", "vn_address"]),
  international: new Set(["ssn", "credit_card", "iban", "email", "intl_phone"]),
};

/**
 * Pure local-first PII detector combining strict Vietnamese/International regex,
 * checksum verification (Luhn for credit cards, ISO 7064 Mod-97 for IBAN),
 * and contextual keyword scoring.
 */
export function detectPiiInText(
  text: string,
  preset: PiiPreset = "all",
  customCategories?: PiiCategory[]
): PiiFinding[] {
  const allowed =
    preset === "custom" && customCategories && customCategories.length > 0
      ? new Set(customCategories)
      : PRESET_CATEGORIES[preset === "custom" ? "all" : preset];

  const findings: PiiFinding[] = [];
  const claimed: Array<[number, number]> = [];
  const isOverlapping = (s: number, e: number) =>
    claimed.some(([cs, ce]) => s < ce && e > cs);

  const push = (category: PiiCategory, value: string, start: number, end: number, confidence: number, region: "vn" | "intl") => {
    if (!allowed.has(category)) return;
    if (!value.trim() || isOverlapping(start, end)) return;
    claimed.push([start, end]);
    findings.push({
      category,
      value,
      masked: maskValue(value),
      startIndex: start,
      endIndex: end,
      confidence,
      region,
    });
  };

  // High-specificity identifiers first (to prevent shorter numeric rules stealing matches)
  // 1. IBAN (Mod-97 checksum verified)
  for (const m of text.matchAll(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g)) {
    if (isValidIban(m[0])) {
      push("iban", m[0], m.index ?? 0, (m.index ?? 0) + m[0].length, 0.99, "intl");
    }
  }

  // 2. Credit Card (Luhn verified; contextual 4x4 formatted card numbers flagged for review)
  for (const m of text.matchAll(/\b(?:\d[ -]?){13,18}\d\b/g)) {
    if (isValidLuhn(m[0])) {
      push("credit_card", m[0], m.index ?? 0, (m.index ?? 0) + m[0].length, 0.98, "intl");
    }
  }
  for (const m of text.matchAll(/(?:Thẻ(?:\s*tín\s*dụng|\s*Visa|\s*MasterCard)?|Credit\s*Card|Card)\s*[:#-]?\s*(\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4})\b/gi)) {
    const val = m[1]!;
    const idx = (m.index ?? 0) + m[0].indexOf(val);
    push("credit_card", val, idx, idx + val.length, isValidLuhn(val) ? 0.98 : 0.78, "intl");
  }

  // 3. Email
  for (const m of text.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)) {
    push("email", m[0], m.index ?? 0, (m.index ?? 0) + m[0].length, 0.97, "intl");
  }

  // 4. SSN
  for (const m of text.matchAll(/\b\d{3}-\d{2}-\d{4}\b/g)) {
    push("ssn", m[0], m.index ?? 0, (m.index ?? 0) + m[0].length, 0.96, "intl");
  }

  // 5. Vietnamese Bank Account (contextual STK / Số tài khoản [giả/mẫu/ngân hàng...] + 8–19 digits)
  for (const m of text.matchAll(
    /(?:STK|Số\s*TK|(?:Số\s*)?tài\s*khoản(?:\s+(?:ngân\s*hàng|nh|nhận|chuyển|giả|mẫu|cá\s*nhân|công\s*ty))?|Account(?:\s*(?:No|Number))?)\s*[:#.-]?\s*(\d{8,19})\b/gi
  )) {
    const val = m[1]!;
    const idx = (m.index ?? 0) + m[0].indexOf(val);
    push("bank_account", val, idx, idx + val.length, 0.94, "vn");
  }

  // 6. CCCD (12 digits with valid VN province prefix 001..096) & CMND (9 digits with context)
  for (const m of text.matchAll(/\b(0(?:0[1-9]|[1-8]\d|9[0-6])\d{9})\b/g)) {
    push("cccd", m[1]!, m.index ?? 0, (m.index ?? 0) + m[1]!.length, 0.95, "vn");
  }
  for (const m of text.matchAll(/(?:CCCD|CMND|Căn\s*cước)(?:\s*cũ)?\s*[:#-]?\s*(\d{9,12})\b/gi)) {
    const val = m[1]!;
    const idx = (m.index ?? 0) + m[0].indexOf(val);
    push("cccd", val, idx, idx + val.length, 0.93, "vn");
  }

  // 7. Vietnamese Tax ID (MST — contextual 10 or 10-3 digits)
  for (const m of text.matchAll(/(?:MST|Mã\s*số\s*thuế)\s*[:#-]?\s*(\d{10}(?:-\d{3})?)\b/gi)) {
    const val = m[1]!;
    const idx = (m.index ?? 0) + m[0].indexOf(val);
    push("vn_tax_id", val, idx, idx + val.length, 0.94, "vn");
  }

  // 8. Vietnamese Phone
  for (const m of text.matchAll(/(?<!\d)((?:\+84|0)(?:3|5|7|8|9)\d{8})(?!\d)/g)) {
    push("vn_phone", m[1]!, m.index ?? 0, (m.index ?? 0) + m[1]!.length, 0.92, "vn");
  }

  // 9. Date of birth (contextual)
  for (const m of text.matchAll(/(?:Ngày\s*sinh|Sinh\s*ngày|DOB)\s*[:#-]?\s*(\d{1,2}[/-]\d{1,2}[/-](?:19|20)\d{2})\b/gi)) {
    const val = m[1]!;
    const idx = (m.index ?? 0) + m[0].indexOf(val);
    push("dob", val, idx, idx + val.length, 0.92, "vn");
  }

  // 10. Vietnamese Street Address (contextual, stops before subsequent form labels)
  for (const m of text.matchAll(
    /(?:Địa\s*chỉ|Đ\/c)\s*[:#-]?\s*(.+?(?:Đường|Phường|Quận|Huyện|TP\.?\s*HCM|Hà\s*Nội|Đà\s*Nẵng|Tỉnh).*?)(?=\s*(?:Email|Thẻ|IBAN|SSN|MST|STK|CCCD|CMND|Điện\s*thoại|SĐT|Ngày\s*sinh|Mã\s*hợp\s*đồng|Trang\s*web)\s*[:#-]|[\n;]|$)/gi
  )) {
    const val = m[1]!.trim();
    const idx = (m.index ?? 0) + m[0].indexOf(val);
    push("vn_address", val, idx, idx + val.length, 0.88, "vn");
  }

  // 11. International Phone (excluding VN +84 already claimed)
  for (const m of text.matchAll(/\+(?!84)\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}/g)) {
    push("intl_phone", m[0], m.index ?? 0, (m.index ?? 0) + m[0].length, 0.86, "intl");
  }

  return findings.sort((a, b) => a.startIndex - b.startIndex);
}
