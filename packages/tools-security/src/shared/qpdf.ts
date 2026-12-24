export interface QpdfRuntime {
  callMain: (args: string[]) => number;
  FS: {
    writeFile: (path: string, data: Uint8Array) => void;
    readFile: (path: string) => Uint8Array;
    unlink: (path: string) => void;
  };
}

let cachedFactory:
  | ((opts?: {
      locateFile?: (file: string) => string;
      print?: (s: string) => void;
      printErr?: (s: string) => void;
      noInitialRun?: boolean;
    }) => Promise<QpdfRuntime>)
  | null = null;

async function resolveQpdfWasmUrl(): Promise<string> {
  if (typeof window !== "undefined" || typeof self !== "undefined") {
    const g = globalThis as unknown as { location?: { origin?: string } };
    if (g.location?.origin && /^https?:/.test(g.location.origin)) {
      return `${g.location.origin}/wasm/qpdf.wasm`;
    }
  }
  const nodeModuleSpec = "node:module";
  const nodeMod = (await import(/* @vite-ignore */ nodeModuleSpec)) as {
    createRequire: (url: string) => { resolve: (id: string) => string };
  };
  const req = nodeMod.createRequire(import.meta.url);
  return req.resolve("@neslinesli93/qpdf-wasm/dist/qpdf.wasm");
}

export async function runQpdf(
  inputBytes: Uint8Array,
  buildArgs: (inPath: string, outPath: string) => string[]
): Promise<{ exitCode: number; output: Uint8Array | null; stderr: string }> {
  if (!cachedFactory) {
    const mod = await import("@neslinesli93/qpdf-wasm");
    cachedFactory = mod.default as unknown as NonNullable<typeof cachedFactory>;
  }
  const wasmLoc = await resolveQpdfWasmUrl();
  const stderrBuf: string[] = [];
  const origConsoleErr = console.error;
  console.error = (...m: unknown[]) => {
    stderrBuf.push(m.map(String).join(" "));
  };
  let qpdf: QpdfRuntime;
  try {
    qpdf = await cachedFactory({
      locateFile: () => wasmLoc,
      noInitialRun: true,
      print: () => {},
      printErr: (msg: string) => {
        stderrBuf.push(msg);
      },
    });
  } catch (err) {
    console.error = origConsoleErr;
    throw err;
  }

  const inPath = "/in.pdf";
  const outPath = "/out.pdf";
  try {
    qpdf.FS.writeFile(inPath, inputBytes);
    const args = buildArgs(inPath, outPath);
    const exitCode = qpdf.callMain(args);
    let output: Uint8Array | null = null;
    try {
      const raw = qpdf.FS.readFile(outPath);
      const copy = new Uint8Array(raw.byteLength);
      copy.set(raw);
      output = copy;
    } catch {
      output = null;
    }
    return { exitCode, output, stderr: stderrBuf.join(" ").trim() };
  } finally {
    console.error = origConsoleErr;
    try {
      qpdf.FS.unlink(inPath);
    } catch {
      // ignore
    }
    try {
      qpdf.FS.unlink(outPath);
    } catch {
      // ignore
    }
  }
}
