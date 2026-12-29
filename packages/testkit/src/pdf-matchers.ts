import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type PdfInput = Uint8Array | string;

function withTempPdf<T>(input: PdfInput, fn: (filePath: string) => T): T {
  if (typeof input === "string") {
    return fn(input);
  }
  const tmpFile = path.join(
    os.tmpdir(),
    `filedit-test-${process.pid}-${crypto.randomUUID()}.pdf`
  );
  fs.writeFileSync(tmpFile, input);
  try {
    return fn(tmpFile);
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      // ignore cleanup errors
    }
  }
}

function runExec(cmd: string, args: string[]): { stdout: string; stderr: string; exitCode: number } {
  try {
    const stdout = execFileSync(cmd, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 64 * 1024 * 1024,
    });
    return { stdout, stderr: "", exitCode: 0 };
  } catch (err) {
    const e = err as { status?: number; stdout?: string | Buffer; stderr?: string | Buffer };
    return {
      stdout: e.stdout ? e.stdout.toString("utf8") : "",
      stderr: e.stderr ? e.stderr.toString("utf8") : "",
      exitCode: e.status ?? 1,
    };
  }
}

/**
 * Verifies PDF structural integrity via real `qpdf --check`.
 * Note: qpdf exit code 0 = clean, 3 = valid with warnings, 2 = error/corrupted.
 */
export function expectValidPdf(input: PdfInput, password?: string): string {
  return withTempPdf(input, (filePath) => {
    const args = ["--check"];
    if (password !== undefined) {
      args.push(`--password=${password}`);
    }
    args.push(filePath);
    const res = runExec("qpdf", args);
    if (res.exitCode !== 0 && res.exitCode !== 3) {
      throw new Error(
        `qpdf --check failed (exit ${res.exitCode}):\n${res.stdout}\n${res.stderr}`
      );
    }
    return `${res.stdout}\n${res.stderr}`.trim();
  });
}

export function expectPageCount(input: PdfInput, expected: number, password?: string): number {
  return withTempPdf(input, (filePath) => {
    const args = ["--show-npages"];
    if (password !== undefined) {
      args.push(`--password=${password}`);
    }
    args.push(filePath);
    const res = runExec("qpdf", args);
    if (res.exitCode !== 0) {
      throw new Error(`qpdf --show-npages failed: ${res.stderr || res.stdout}`);
    }
    const actual = Number.parseInt(res.stdout.trim(), 10);
    if (actual !== expected) {
      throw new Error(`Expected ${expected} pages, got ${actual}`);
    }
    return actual;
  });
}

export function getPageRotations(input: PdfInput, password?: string): number[] {
  return withTempPdf(input, (filePath) => {
    const args = ["--json", "--json-key=pages"];
    if (password !== undefined) {
      args.push(`--password=${password}`);
    }
    args.push(filePath);
    const res = runExec("qpdf", args);
    if (res.exitCode !== 0) {
      throw new Error(`qpdf --json failed: ${res.stderr || res.stdout}`);
    }
    const parsed = JSON.parse(res.stdout) as {
      pages?: Array<{ object: string }>;
    };
    const fullArgs = ["--json"];
    if (password !== undefined) {
      fullArgs.push(`--password=${password}`);
    }
    fullArgs.push(filePath);
    const fullRes = runExec("qpdf", fullArgs);
    if (fullRes.exitCode !== 0) {
      throw new Error(`qpdf full --json failed: ${fullRes.stderr || fullRes.stdout}`);
    }
    const full = JSON.parse(fullRes.stdout) as {
      qpdf?: Array<Record<string, { value?: Record<string, unknown> }>>;
      pages?: Array<{ object: string }>;
    };
    const objMap = full.qpdf?.[1] ?? {};
    const pageList = parsed.pages ?? full.pages ?? [];
    return pageList.map((p) => {
      const entry = objMap[`obj:${p.object}`]?.value;
      const rot = entry?.["/Rotate"];
      if (typeof rot === "number") return ((rot % 360) + 360) % 360;
      return 0;
    });
  });
}

export function expectPageRotations(
  input: PdfInput,
  expectedAngles: number[],
  password?: string
): void {
  const actual = getPageRotations(input, password);
  if (actual.length !== expectedAngles.length) {
    throw new Error(
      `Page count mismatch for rotations: expected ${expectedAngles.length}, got ${actual.length}`
    );
  }
  for (let i = 0; i < expectedAngles.length; i++) {
    const exp = ((expectedAngles[i]! % 360) + 360) % 360;
    if (actual[i] !== exp) {
      throw new Error(
        `Page ${i + 1} rotation mismatch: expected ${exp}°, got ${actual[i]}° (all: ${actual.join(", ")})`
      );
    }
  }
}

export interface EncryptedPdfExpectations {
  password: string;
  ownerPassword?: string;
  revision?: number;
  checkPrint?: string;
  checkExtract?: string;
  checkModify?: string;
}

/**
 * Verifies AES-256 encryption using real `qpdf --show-encryption`.
 * Also confirms opening without a password fails.
 */
export function expectEncryptedPdf(input: PdfInput, opts: EncryptedPdfExpectations): string {
  return withTempPdf(input, (filePath) => {
    // 1. Opening without password must fail
    const noPw = runExec("qpdf", ["--check", filePath]);
    if (noPw.exitCode === 0) {
      throw new Error("Expected PDF to reject opening without password, but qpdf succeeded.");
    }

    // 2. Inspect encryption dictionary with password
    const res = runExec("qpdf", [`--password=${opts.password}`, "--show-encryption", filePath]);
    const output = `${res.stdout}\n${res.stderr}`.trim();
    if (res.exitCode !== 0 && res.exitCode !== 3) {
      throw new Error(`qpdf --show-encryption failed (exit ${res.exitCode}):\n${output}`);
    }

    const expectedRev = opts.revision ?? 6;
    if (!new RegExp(`R\\s*=\\s*${expectedRev}\\b`).test(output)) {
      throw new Error(`Expected encryption revision R = ${expectedRev}, got:\n${output}`);
    }
    if (!/AESv3|AES.*256|256.*AES/i.test(output)) {
      throw new Error(`Expected 256-bit AES (AESv3 / R=6) encryption, got:\n${output}`);
    }
    if (opts.checkPrint && !output.toLowerCase().includes(opts.checkPrint.toLowerCase())) {
      throw new Error(`Expected print permission '${opts.checkPrint}' not found in:\n${output}`);
    }
    if (opts.checkExtract && !output.toLowerCase().includes(opts.checkExtract.toLowerCase())) {
      throw new Error(`Expected extract permission '${opts.checkExtract}' not found in:\n${output}`);
    }
    if (opts.checkModify && !output.toLowerCase().includes(opts.checkModify.toLowerCase())) {
      throw new Error(`Expected modify permission '${opts.checkModify}' not found in:\n${output}`);
    }

    if (opts.ownerPassword) {
      const ownerCheck = runExec("qpdf", [
        `--password=${opts.ownerPassword}`,
        "--check",
        filePath,
      ]);
      if (ownerCheck.exitCode !== 0 && ownerCheck.exitCode !== 3) {
        throw new Error(
          `Owner password failed qpdf --check (exit ${ownerCheck.exitCode}):\n${ownerCheck.stderr}`
        );
      }
    }

    return output;
  });
}

export function extractPdfText(input: PdfInput, password?: string): string {
  return withTempPdf(input, (filePath) => {
    const args = ["-enc", "UTF-8"];
    if (password !== undefined) {
      args.push("-upw", password);
    }
    args.push(filePath, "-");
    const res = runExec("pdftotext", args);
    if (res.exitCode !== 0) {
      throw new Error(`pdftotext failed (exit ${res.exitCode}): ${res.stderr}`);
    }
    return res.stdout;
  });
}

export function expectTextContains(input: PdfInput, needle: string, password?: string): void {
  const text = extractPdfText(input, password);
  if (!text.includes(needle)) {
    throw new Error(
      `Expected extracted PDF text to contain "${needle}".\nExtracted snippet:\n${text.slice(0, 600)}`
    );
  }
}

export function expectTextNotContains(input: PdfInput, needle: string, password?: string): void {
  const text = extractPdfText(input, password);
  if (text.includes(needle)) {
    throw new Error(`Expected extracted PDF text NOT to contain "${needle}", but it leaked.`);
  }
}

export function getPdfJson(input: PdfInput, password?: string): Record<string, unknown> {
  return withTempPdf(input, (filePath) => {
    const args = ["--json"];
    if (password !== undefined) {
      args.push(`--password=${password}`);
    }
    args.push(filePath);
    const res = runExec("qpdf", args);
    if (res.exitCode !== 0 && res.exitCode !== 3) {
      throw new Error(`qpdf --json failed (exit ${res.exitCode}): ${res.stderr || res.stdout}`);
    }
    return JSON.parse(res.stdout) as Record<string, unknown>;
  });
}

export function getPageDimensions(
  input: PdfInput,
  password?: string
): Array<{ width: number; height: number }> {
  const json = getPdfJson(input, password) as {
    qpdf?: Array<Record<string, { value?: Record<string, unknown> }>>;
    pages?: Array<{ object: string }>;
  };
  const objMap = json.qpdf?.[1] ?? {};
  const pageList = json.pages ?? [];
  return pageList.map((p) => {
    const entry = objMap[`obj:${p.object}`]?.value;
    const box = (entry?.["/CropBox"] ?? entry?.["/MediaBox"]) as number[] | undefined;
    if (!Array.isArray(box) || box.length !== 4) {
      return { width: 0, height: 0 };
    }
    return {
      width: Number((box[2]! - box[0]!).toFixed(2)),
      height: Number((box[3]! - box[1]!).toFixed(2)),
    };
  });
}

export function getPdfQdf(input: PdfInput, password?: string): string {
  return withTempPdf(input, (filePath) => {
    const outFile = path.join(os.tmpdir(), `filedit-qdf-${process.pid}-${crypto.randomUUID()}.pdf`);
    try {
      const args = ["--qdf", "--object-streams=disable"];
      if (password !== undefined) {
        args.push(`--password=${password}`);
      }
      args.push(filePath, outFile);
      const res = runExec("qpdf", args);
      if (res.exitCode !== 0 && res.exitCode !== 3) {
        throw new Error(`qpdf --qdf failed (exit ${res.exitCode}): ${res.stderr}`);
      }
      return fs.readFileSync(outFile, "latin1");
    } finally {
      try {
        if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
      } catch {
        // ignore cleanup
      }
    }
  });
}

export function expectLinearizedPdf(input: PdfInput): string {
  return withTempPdf(input, (filePath) => {
    const res = runExec("qpdf", ["--check-linearization", filePath]);
    const out = `${res.stdout}\n${res.stderr}`.trim();
    if (res.exitCode !== 0) {
      throw new Error(`qpdf --check-linearization failed (exit ${res.exitCode}): ${out}`);
    }
    return out;
  });
}

/**
 * Rasterizes a single 1-based page via Poppler `pdftoppm -png` for independent visual verification.
 */
export function renderPdfPageViaPdftoppm(
  input: PdfInput,
  page1Based = 1,
  dpi = 72
): Buffer {
  return withTempPdf(input, (filePath) => {
    const prefix = path.join(os.tmpdir(), `filedit-ppm-${process.pid}-${crypto.randomUUID()}`);
    const outFile = `${prefix}.png`;
    try {
      const res = runExec("pdftoppm", [
        "-png",
        "-singlefile",
        "-r",
        String(dpi),
        "-f",
        String(page1Based),
        "-l",
        String(page1Based),
        filePath,
        prefix,
      ]);
      if (res.exitCode !== 0 || !fs.existsSync(outFile)) {
        throw new Error(`pdftoppm failed (exit ${res.exitCode}): ${res.stderr}`);
      }
      return fs.readFileSync(outFile);
    } finally {
      try {
        if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
      } catch {
        // ignore cleanup error
      }
    }
  });
}
