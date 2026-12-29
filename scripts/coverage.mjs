import fs from "node:fs";
import path from "node:path";

/**
 * Reads Appendix A tool ID matrix and compares against implemented manifests in packages/tools-*.
 * Used to track KPI K1 (feature parity) and K2 (local-first ratio).
 */
const APPENDIX_A_IDS = [
  // Tổ chức PDF (10)
  "pdf.merge", "pdf.assemble", "pdf.split", "pdf.remove-pages", "pdf.extract-pages",
  "pdf.organize", "pdf.rotate", "pdf.remove-blank", "pdf.crop", "pdf.resize",
  // Dàn trang in (5)
  "pdf.nup", "pdf.booklet", "pdf.poster", "pdf.split-half", "pdf.print-wizard",
  // Đánh dấu & Phủ (4)
  "pdf.page-numbers", "pdf.watermark", "pdf.header-footer", "pdf.overlay",
  // Cấu trúc & Màu (8)
  "pdf.bookmarks", "pdf.metadata", "pdf.flatten", "pdf.rasterize",
  "optimize.grayscale", "optimize.bw-1bit", "optimize.invert", "optimize.page-color",
  // Sáng tạo cục bộ (4)
  "pdf.write", "pdf.qr-code", "pdf.photo-collage", "pdf.card-maker",
  // Ảnh <-> PDF & XPS (6)
  "convert.img2pdf", "convert.pdf2img", "pdf.extract-images",
  "convert.xps2pdf", "convert.txt2pdf", "convert.md2pdf",
  // Bảo mật cơ bản (6)
  "security.protect", "security.unlock", "security.password-gen",
  "optimize.repair", "sign.simple", "pdf.search-multi",
  // Editor & Reader (7)
  "edit.editor", "edit.annotate", "edit.text-replace", "pdf.compare",
  "pdf.copy-content", "pdf.layers", "pdf.measure",
  // Biểu mẫu (3)
  "forms.fill", "forms.create", "forms.detect",
  // Bảo mật sâu & Ký số (5)
  "security.redact", "security.smart-redact", "security.sanitize", "sign.digital", "sign.verify",
  // OCR & Scan (2)
  "ocr.searchable", "ocr.scan-tools",
  // Tối ưu & Trích xuất (6)
  "optimize.compress", "optimize.space-audit", "optimize.linearize",
  "pdf.to-markdown", "pdf.extract-text", "pdf.extract-tables",
  // iLoveIMG Suite (11)
  "img.compress", "img.resize", "img.crop", "img.smart-rotate", "img.watermark",
  "img.blur-privacy", "img.meme", "img.photo-editor", "img.jpg2gif", "img.ai-cleanup", "convert.html2img",
  // Office & Chuẩn (4)
  "convert.office2pdf", "convert.pdf2office", "convert.pdf2pdfa", "optimize.cmyk",
  // Convertio 300+ & LAN (6)
  "convert.image", "convert.ebook", "convert.archive", "convert.font", "convert.cad", "transfer.lan-wifi",
  // Media Studio (10)
  "media.video-convert", "media.video-trim", "media.compress-video", "media.gif-editor",
  "media.add-subtitles", "media.extract-audio", "media.audio-convert", "media.audio-editor",
  "media.audio-metadata", "media.tts",
  // AI Suite (9)
  "ai.summarize", "ai.ask", "ai.spaces", "ai.translate-pdf", "ai.extract",
  "ai.podcast", "ai.chat-edit", "media.voice-transcribe", "media.video-translate",
  // Workflow & Cloud (6)
  "workflow.builder", "connector.gdrive", "connector.dropbox", "connector.onedrive",
  "share.link", "sign.request", "files.manager",
  // Enterprise (14)
  "preflight.output-preview", "preflight.ink-manager", "preflight.transparency-flatten",
  "preflight.convert-colors", "preflight.printer-marks", "preflight.profiles",
  "pdf.accessibility", "edit.text-reflow", "sign.timestamp", "pdf.portfolios",
  "pdf.multimedia", "pdf.actions-js", "collab.shared-review", "invoice.vn", "invoice.eu",
];

const packagesDir = path.resolve("packages");
const found = [];

for (const entry of fs.readdirSync(packagesDir)) {
  if (!entry.startsWith("tools-") && entry !== "workflow") continue;
  const srcDir = path.join(packagesDir, entry, "src");
  if (!fs.existsSync(srcDir)) continue;
  for (const file of fs.readdirSync(srcDir)) {
    if (!file.endsWith(".ts") || file === "index.ts" || file === "img-meta.ts") continue;
    const text = fs.readFileSync(path.join(srcDir, file), "utf8");
    const idMatch = text.match(/id:\s*["']([a-z0-9-]+\.[a-z0-9-]+)["']/);
    const statusMatch = text.match(/status:\s*["'](alpha|beta|stable)["']/);
    const sendsMatch = text.match(/sendsDataOffDevice:\s*(true|false)/);
    if (idMatch && statusMatch) {
      found.push({
        id: idMatch[1],
        status: statusMatch[1],
        localFirst: sendsMatch ? sendsMatch[1] === "false" : true,
        package: entry,
      });
    }
  }
}

const totalTarget = APPENDIX_A_IDS.length;
const betaPlus = found.filter((t) => t.status === "beta" || t.status === "stable");
const localCount = found.filter((t) => t.localFirst).length;

console.log("=== FILEdit Feature Coverage (Appendix A) ===");
console.log(`Target tools (Appendix A): ${totalTarget}`);
console.log(`Registered plugins       : ${found.length} (${((found.length / totalTarget) * 100).toFixed(1)}%)`);
console.log(`Beta+ plugins            : ${betaPlus.length} (${((betaPlus.length / totalTarget) * 100).toFixed(1)}%)`);
console.log(
  `Local-First ratio (K2)   : ${found.length ? ((localCount / found.length) * 100).toFixed(1) : "0.0"}% (${localCount}/${found.length})`
);
console.log("\nRegistered plugins:");
for (const f of found) {
  console.log(`  - ${f.id.padEnd(22)} [${f.status}] local=${f.localFirst} (${f.package})`);
}
