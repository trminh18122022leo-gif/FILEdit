import fs from "node:fs";
import path from "node:path";

/**
 * License Gate (Rule 9):
 * - Blocks AGPL-3.0, Ghostscript, MuPDF, and GPL runtime packages in production dependencies.
 * - Verifies Cargo.toml has no forbidden AGPL crates or tauri-plugin-updater (Rule 3).
 * - Generates THIRD_PARTY_NOTICES.txt at repository root.
 */
const FORBIDDEN_NAME_PATTERNS = [/ghostscript/i, /\bmupdf\b/i, /\bgs\b.*wasm/i, /tauri-plugin-updater/i];
const FORBIDDEN_LICENSE_PATTERNS = [/\bAGPL\b/i, /\bSSPL\b/i, /\bGPL-?[23]/i];

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function collectWorkspaceDirs() {
  const dirs = [];
  for (const group of ["apps", "packages"]) {
    const base = path.resolve(group);
    if (!fs.existsSync(base)) continue;
    for (const name of fs.readdirSync(base)) {
      const full = path.join(base, name);
      if (fs.existsSync(path.join(full, "package.json"))) {
        dirs.push(full);
      }
    }
  }
  return dirs;
}

const prodDeps = new Map(); // name -> { version, license, from }
const violations = [];

// 1. Collect all declared production dependencies across apps/* and packages/*
const workspaceDirs = collectWorkspaceDirs();
for (const dir of workspaceDirs) {
  const pkg = readJson(path.join(dir, "package.json"));
  const deps = pkg.dependencies ?? {};
  for (const [name, spec] of Object.entries(deps)) {
    if (String(spec).startsWith("workspace:")) continue;
    if (FORBIDDEN_NAME_PATTERNS.some((re) => re.test(name))) {
      violations.push(`FORBIDDEN package '${name}' in ${path.relative(process.cwd(), dir)}/package.json`);
    }
    if (!prodDeps.has(name)) {
      // Resolve package.json from workspace node_modules or root .pnpm store
      let resolvedPkg = null;
      const directCandidate = path.join(dir, "node_modules", name, "package.json");
      if (fs.existsSync(directCandidate)) {
        resolvedPkg = readJson(directCandidate);
      } else {
        const rootCandidate = path.join(process.cwd(), "node_modules", name, "package.json");
        if (fs.existsSync(rootCandidate)) {
          resolvedPkg = readJson(rootCandidate);
        }
      }
      const license =
        typeof resolvedPkg?.license === "string"
          ? resolvedPkg.license
          : resolvedPkg?.license?.type ?? "UNKNOWN";
      const version = resolvedPkg?.version ?? String(spec);
      const repository =
        typeof resolvedPkg?.repository === "string"
          ? resolvedPkg.repository
          : resolvedPkg?.repository?.url ?? "";
      prodDeps.set(name, { version, license, repository, from: pkg.name });
    }
  }
}

// 2. Recursively scan ALL transitive packages inside node_modules/.pnpm
const pnpmDir = path.resolve("node_modules/.pnpm");
let transitiveCount = 0;
const checkedTransitive = new Set();

function checkPkgLicense(name, version, license, sourceLabel) {
  if (FORBIDDEN_NAME_PATTERNS.some((re) => re.test(name))) {
    violations.push(`FORBIDDEN package '${name}@${version}' (${sourceLabel})`);
  }
  if (!license || !FORBIDDEN_LICENSE_PATTERNS.some((re) => re.test(license))) {
    return;
  }
  // Dual-licensed MIT/Apache OR GPL, or Apache-2.0 AND LGPL (sharp/libvips), is permitted
  const isPermissiveDual =
    /\b(MIT|Apache-2\.0|BSD|ISC|LGPL)\b/i.test(license) && /\bOR\b/i.test(license);
  const isDynamicLgpl = /\bLGPL\b/i.test(license) && !/\bAGPL\b/i.test(license);
  if (!isPermissiveDual && !isDynamicLgpl) {
    violations.push(`DISALLOWED license '${license}' on '${name}@${version}' (${sourceLabel})`);
  }
}

for (const [name, info] of prodDeps.entries()) {
  checkPkgLicense(name, info.version, info.license, `declared by ${info.from}`);
}

if (fs.existsSync(pnpmDir)) {
  for (const storeEntry of fs.readdirSync(pnpmDir)) {
    const nmDir = path.join(pnpmDir, storeEntry, "node_modules");
    if (!fs.existsSync(nmDir)) continue;
    for (const entry of fs.readdirSync(nmDir)) {
      if (entry.startsWith(".")) continue;
      const candidateDirs = entry.startsWith("@")
        ? fs
            .readdirSync(path.join(nmDir, entry))
            .map((sub) => path.join(nmDir, entry, sub))
        : [path.join(nmDir, entry)];
      for (const pkgDir of candidateDirs) {
        const pkgJsonPath = path.join(pkgDir, "package.json");
        if (!fs.existsSync(pkgJsonPath)) continue;
        try {
          const pkgJson = readJson(pkgJsonPath);
          const key = `${pkgJson.name}@${pkgJson.version}`;
          if (checkedTransitive.has(key)) continue;
          checkedTransitive.add(key);
          transitiveCount += 1;
          const lic =
            typeof pkgJson.license === "string"
              ? pkgJson.license
              : pkgJson.license?.type ??
                (Array.isArray(pkgJson.licenses)
                  ? pkgJson.licenses.map((l) => l.type).join(" OR ")
                  : "");
          checkPkgLicense(pkgJson.name ?? entry, pkgJson.version ?? "0", lic, "transitive .pnpm");
        } catch {
          // skip unreadable package.json
        }
      }
    }
  }
}

// 3. Scan pnpm lockfile package names for Ghostscript/MuPDF/ffmpeg GPL core
const lockPath = path.resolve("pnpm-lock.yaml");
if (fs.existsSync(lockPath)) {
  const lockText = fs.readFileSync(lockPath, "utf8");
  for (const bad of ["ghostscript", "mupdf", "@ffmpeg/core@", "libx264", "libx265", "tauri-plugin-updater"]) {
    if (lockText.includes(bad)) {
      violations.push(`FORBIDDEN dependency reference '${bad}' detected in pnpm-lock.yaml`);
    }
  }
}

// 4. Verify Cargo.toml & Cargo.lock (Rule 3 & Rule 9)
const cargoPath = path.resolve("apps/desktop/src-tauri/Cargo.toml");
if (fs.existsSync(cargoPath)) {
  const cargoText = fs.readFileSync(cargoPath, "utf8");
  for (const re of FORBIDDEN_NAME_PATTERNS) {
    if (re.test(cargoText)) {
      violations.push(`FORBIDDEN crate pattern ${re} detected in Cargo.toml`);
    }
  }
}
const cargoLockPath = path.resolve("apps/desktop/src-tauri/Cargo.lock");
let cargoCrateCount = 0;
if (fs.existsSync(cargoLockPath)) {
  const lockText = fs.readFileSync(cargoLockPath, "utf8");
  const crateNames = [...lockText.matchAll(/^name\s*=\s*"([^"]+)"/gm)].map((m) => m[1]);
  cargoCrateCount = crateNames.length;
  for (const crateName of crateNames) {
    for (const re of FORBIDDEN_NAME_PATTERNS) {
      if (re.test(crateName)) {
        violations.push(`FORBIDDEN crate '${crateName}' detected in Cargo.lock`);
      }
    }
  }
}

// 5. Generate THIRD_PARTY_NOTICES.txt
const sortedEntries = [...prodDeps.entries()].sort((a, b) => a[0].localeCompare(b[0]));
const lines = [
  "FILEdit — THIRD-PARTY SOFTWARE NOTICES AND LICENSES",
  "====================================================",
  "",
  "Generated automatically by scripts/license-check.mjs (Rule 9 — License Gate).",
  "Policy: ZERO AGPL-3.0 (no Ghostscript / MuPDF). FFmpeg must be LGPL-2.1+.",
  "sharp dynamically links libvips (Apache-2.0 / LGPL-3.0).",
  "",
  "--- Production JavaScript / WASM Dependencies ---",
  "",
];

for (const [name, info] of sortedEntries) {
  lines.push(`${name}@${info.version}`);
  lines.push(`  License: ${info.license}`);
  if (info.repository) lines.push(`  Repository: ${info.repository}`);
  lines.push("");
}

lines.push("--- Build / Asset Tooling (Non-bundled) ---");
lines.push("sharp@0.35.6 — License: Apache-2.0 (dynamically linked libvips: LGPL-3.0-or-later)");
lines.push("Rust/Tauri v2 desktop shell — License: Apache-2.0 OR MIT");
lines.push("");
lines.push("--- Bundled Offline Fonts ---");
lines.push("@fontsource/be-vietnam-pro — License: OFL-1.1");
lines.push("@fontsource-variable/plus-jakarta-sans — License: OFL-1.1");
lines.push("@fontsource-variable/jetbrains-mono — License: OFL-1.1");
lines.push("Noto Sans (Regular/Bold TTF for pdf-lib embedding) — License: OFL-1.1");
lines.push("Be Vietnam Pro (Regular/Bold TTF for pdf-lib embedding) — License: OFL-1.1");
lines.push("");
lines.push("--- Embedded Native/WASM Engines ---");
lines.push("qpdf (via @neslinesli93/qpdf-wasm) — License: Apache-2.0 (wrapper: ISC)");
lines.push("pdf-lib — License: MIT");
lines.push("pdfjs-dist — License: Apache-2.0");
lines.push("tesseract.js (vie + eng traineddata) — License: Apache-2.0");
lines.push("node-forge — License: BSD-3-Clause");
lines.push("gifenc — License: MIT");
lines.push("konva — License: MIT");
lines.push("pixelmatch — License: ISC");
lines.push("sharp (dynamically linked libvips LGPL-3.0-or-later) — License: Apache-2.0 / LGPL-3.0");
lines.push("");

const noticePath = path.resolve("THIRD_PARTY_NOTICES.txt");
fs.writeFileSync(noticePath, lines.join("\n"), "utf8");

console.log(`=== FILEdit License Gate (Rule 9) ===`);
console.log(`Production deps scanned : ${prodDeps.size}`);
console.log(`Transitive .pnpm scanned: ${transitiveCount}`);
console.log(`Cargo.lock crates       : ${cargoCrateCount}`);
console.log(`Generated notice file   : THIRD_PARTY_NOTICES.txt`);

if (violations.length > 0) {
  console.error("\nFAIL — License violations detected:");
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log("PASS — Zero AGPL/Ghostscript/MuPDF/GPL runtime violations detected.");
