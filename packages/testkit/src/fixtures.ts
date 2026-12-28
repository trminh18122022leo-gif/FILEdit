import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const thisDir = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(thisDir, "../../..");
export const FIXTURES_DIR = path.join(REPO_ROOT, "tests", "fixtures");

export interface FixtureEntry {
  name: string;
  bytes: number;
  sha256: string;
  mime: string;
  source: string;
  license: string;
  properties: Record<string, unknown>;
}

export interface FixtureManifest {
  schemaVersion: number;
  locked: boolean;
  note: string;
  generatedBy: string;
  generatedAt: string;
  fixtures: FixtureEntry[];
}

export function loadFixtureManifest(): FixtureManifest {
  const raw = fs.readFileSync(path.join(FIXTURES_DIR, "manifest.json"), "utf8");
  return JSON.parse(raw) as FixtureManifest;
}

export function fixturePath(name: string): string {
  const safeName = path.basename(name);
  if (safeName !== name) {
    throw new Error(`Invalid fixture name: ${name}`);
  }
  return path.join(FIXTURES_DIR, safeName);
}

export function loadFixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(fixturePath(name)));
}

export function verifyFixtureChecksums(): { ok: boolean; errors: string[] } {
  const manifest = loadFixtureManifest();
  const errors: string[] = [];

  for (const entry of manifest.fixtures) {
    const full = fixturePath(entry.name);
    if (!fs.existsSync(full)) {
      errors.push(`Missing fixture: ${entry.name}`);
      continue;
    }
    const buf = fs.readFileSync(full);
    if (buf.length !== entry.bytes) {
      errors.push(`Size mismatch for ${entry.name}: expected ${entry.bytes}, got ${buf.length}`);
    }
    const sha = crypto.createHash("sha256").update(buf).digest("hex");
    if (sha !== entry.sha256) {
      errors.push(`SHA-256 mismatch for ${entry.name}: expected ${entry.sha256}, got ${sha}`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export const PHASE1_FIXTURES_DIR = path.join(FIXTURES_DIR, "phase1");

export function phase1FixturePath(name: string): string {
  const safeName = path.basename(name);
  if (safeName !== name) {
    throw new Error(`Invalid phase1 fixture name: ${name}`);
  }
  return path.join(PHASE1_FIXTURES_DIR, safeName);
}

export function loadPhase1Fixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(phase1FixturePath(name)));
}

export function loadPhase1FixtureManifest(): FixtureManifest {
  const raw = fs.readFileSync(path.join(PHASE1_FIXTURES_DIR, "manifest.json"), "utf8");
  return JSON.parse(raw) as FixtureManifest;
}

export function verifyPhase1FixtureChecksums(): { ok: boolean; errors: string[]; count: number } {
  const manifest = loadPhase1FixtureManifest();
  const errors: string[] = [];

  for (const entry of manifest.fixtures) {
    const full = phase1FixturePath(entry.name);
    if (!fs.existsSync(full)) {
      errors.push(`Missing phase1 fixture: ${entry.name}`);
      continue;
    }
    const buf = fs.readFileSync(full);
    if (buf.length !== entry.bytes) {
      errors.push(`Size mismatch for phase1/${entry.name}: expected ${entry.bytes}, got ${buf.length}`);
    }
    const sha = crypto.createHash("sha256").update(buf).digest("hex");
    if (sha !== entry.sha256) {
      errors.push(`SHA-256 mismatch for phase1/${entry.name}: expected ${entry.sha256}, got ${sha}`);
    }
  }

  return { ok: errors.length === 0, errors, count: manifest.fixtures.length };
}

export const PHASE2_FIXTURES_DIR = path.join(FIXTURES_DIR, "phase2");

export function phase2FixturePath(name: string): string {
  const safeName = path.basename(name);
  if (safeName !== name) {
    throw new Error(`Invalid phase2 fixture name: ${name}`);
  }
  return path.join(PHASE2_FIXTURES_DIR, safeName);
}

export function loadPhase2Fixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(phase2FixturePath(name)));
}

export function loadPhase2FixtureManifest(): FixtureManifest {
  const raw = fs.readFileSync(path.join(PHASE2_FIXTURES_DIR, "manifest.json"), "utf8");
  return JSON.parse(raw) as FixtureManifest;
}

export function verifyPhase2FixtureChecksums(): { ok: boolean; errors: string[]; count: number } {
  const manifest = loadPhase2FixtureManifest();
  const errors: string[] = [];

  for (const entry of manifest.fixtures) {
    const full = phase2FixturePath(entry.name);
    if (!fs.existsSync(full)) {
      errors.push(`Missing phase2 fixture: ${entry.name}`);
      continue;
    }
    const buf = fs.readFileSync(full);
    if (buf.length !== entry.bytes) {
      errors.push(`Size mismatch for phase2/${entry.name}: expected ${entry.bytes}, got ${buf.length}`);
    }
    const sha = crypto.createHash("sha256").update(buf).digest("hex");
    if (sha !== entry.sha256) {
      errors.push(`SHA-256 mismatch for phase2/${entry.name}: expected ${entry.sha256}, got ${sha}`);
    }
  }

  return { ok: errors.length === 0, errors, count: manifest.fixtures.length };
}
