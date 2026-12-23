import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("tests/fixtures");
const metaMap = {
  "sample_corrupted_xref.pdf": {
    mime: "application/pdf",
    properties: { validPdf: false, truncatedRatio: 0.7, purpose: "error-handling & repair tests" },
  },
  "sample_encrypted_aes256.pdf": {
    mime: "application/pdf",
    properties: { encrypted: true, algorithm: "AES-256", userPasswordHint: "TestPass123!", pages: 3 },
  },
  "sample_image.jpg": {
    mime: "image/jpeg",
    properties: { width: 800, height: 1100, syntheticText: "FILEDIT SCAN TEST - CCCD: 001099000123" },
  },
  "sample_image.png": {
    mime: "image/png",
    properties: { width: 800, height: 1100, syntheticText: "FILEDIT SCAN TEST - CCCD: 001099000123" },
  },
  "sample_image.webp": {
    mime: "image/webp",
    properties: { width: 800, height: 1100, syntheticText: "FILEDIT SCAN TEST - CCCD: 001099000123" },
  },
  "sample_scanned_skewed.pdf": {
    mime: "application/pdf",
    properties: { pages: 1, rasterizedScan: true, skewDegrees: 4, purpose: "OCR & merge fixture" },
  },
  "sample_vector.svg": {
    mime: "image/svg+xml",
    properties: { width: 200, height: 200, vector: true },
  },
  "sample_vietnamese.docx": {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    properties: { language: "vi", diacritics: "ặ ữ ỳ ẵ Đ đ" },
  },
  "sample_vietnamese.pptx": {
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    properties: { language: "vi", diacritics: "ặ ữ ỳ ẵ Đ đ" },
  },
  "sample_vietnamese.xlsx": {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    properties: { language: "vi", diacritics: "ặ ữ ỳ ẵ Đ đ" },
  },
  "sample_vietnamese_redact.pdf": {
    mime: "application/pdf",
    properties: {
      pages: 3,
      language: "vi",
      diacritics: "ặ ữ ỳ ẵ Đ đ ế ộ ử",
      syntheticPiiOnly: true,
    },
  },
};

const files = fs
  .readdirSync(dir)
  .filter((f) => f !== "manifest.json")
  .sort();

const manifest = {
  schemaVersion: 1,
  locked: true,
  note: "Rule 5: Do NOT edit fixture files under tests/fixtures/**.",
  generatedBy: "scripts/generate_fixtures.py",
  generatedAt: new Date().toISOString(),
  fixtures: files.map((name) => {
    const buf = fs.readFileSync(path.join(dir, name));
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    const extra = metaMap[name] ?? { mime: "application/octet-stream", properties: {} };
    return {
      name,
      bytes: buf.length,
      sha256,
      mime: extra.mime,
      source: "Synthetic (scripts/generate_fixtures.py)",
      license: "CC0-1.0 / Project-Generated",
      properties: extra.properties,
    };
  }),
};

fs.writeFileSync(path.join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`Wrote tests/fixtures/manifest.json with ${manifest.fixtures.length} entries`);
