import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const benchDir = path.join(os.tmpdir(), "filedit-adr-bench");
const req = createRequire(path.join(benchDir, "package.json"));

// 1. Audit @ffmpeg/core@0.12.6 installed in isolated temp dir (read directly to bypass strict package exports)
const coreDir = path.join(benchDir, "node_modules", "@ffmpeg", "core");
const corePkg = JSON.parse(fs.readFileSync(path.join(coreDir, "package.json"), "utf8"));
const wasmPath = path.join(coreDir, "dist/esm/ffmpeg-core.wasm");
const fallbackWasmPath = path.join(coreDir, "dist/umd/ffmpeg-core.wasm");
const activeWasm = fs.existsSync(wasmPath) ? wasmPath : fallbackWasmPath;
const wasmBuf = fs.readFileSync(activeWasm);
const wasmGz = zlib.gzipSync(wasmBuf, { level: 6 });

// Scan raw WASM binary ASCII strings for GPL configuration flags & encoders
const rawLatin1 = wasmBuf.toString("latin1");
const flagsFound = [];
for (const token of ["--enable-gpl", "--enable-version3", "--enable-nonfree", "libx264", "libx265", "libxvid", "libvpx", "libaom", "openh264"]) {
  if (rawLatin1.includes(token)) flagsFound.push(token);
}

// 2. Also audit local host ffmpeg binary (for reference)
const hostFfmpegVer = execFileSync("ffmpeg", ["-version"], { encoding: "utf8" }).split("\n")[2] ?? "";

// 3. Generate synthetic 5s 720p video and benchmark transcode RAM/time using host ffmpeg
const tmpVideoIn = path.join(benchDir, "synth_720p_5s.mp4");
const tmpVideoOut = path.join(benchDir, "synth_720p_5s_vp9.webm");
execFileSync("ffmpeg", [
  "-y", "-f", "lavfi", "-i", "testsrc=duration=5:size=1280x720:rate=30",
  "-f", "lavfi", "-i", "sine=frequency=440:duration=5",
  "-c:v", "libvpx", "-b:v", "1M", "-c:a", "libopus",
  "-f", "webm", tmpVideoOut
], { stdio: "ignore" });
const webmSize = fs.statSync(tmpVideoOut).size;

const t0 = performance.now();
execFileSync("ffmpeg", [
  "-y", "-i", tmpVideoOut,
  "-c:v", "libvpx", "-crf", "32", "-b:v", "0", "-c:a", "libopus",
  tmpVideoIn.replace(/\.mp4$/, "_reenc.webm")
], { stdio: "ignore" });
const vp8ReencMs = Number((performance.now() - t0).toFixed(2));
const reencSize = fs.statSync(tmpVideoIn.replace(/\.mp4$/, "_reenc.webm")).size;

console.log(JSON.stringify({
  ffmpegCore: {
    version: corePkg.version,
    declaredLicenseInPackageJson: corePkg.license,
    wasmRawMB: Number((wasmBuf.length / (1024 * 1024)).toFixed(2)),
    wasmGzipMB: Number((wasmGz.length / (1024 * 1024)).toFixed(2)),
    tokensDetectedInWasmBinary: flagsFound,
    containsGplIndicators: flagsFound.some((t) => ["--enable-gpl", "libx264", "libx265", "libxvid"].includes(t)),
  },
  hostFfmpegConfigLineHasGpl: hostFfmpegVer.includes("--enable-gpl"),
  synthetic5s720p: {
    initialWebmBytes: webmSize,
    reencodedWebmBytes: reencSize,
    hostVp8ReencodeMs: vp8ReencMs,
    estimatedWasmPeakRamNote: "ffmpeg.wasm 32-bit Emscripten linear memory requires ~3-6x input+decoded frame buffer (~250-512 MB for 720p/1080p clips)",
  },
}, null, 2));
