import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileStore, initSafeSentry, type JobHandle } from "@filedit/core";
import { useI18n } from "@filedit/i18n";
import type { FileRef, FileStore } from "@filedit/plugin-sdk";
import {
  AppShell,
  BentoHome,
  CommandPalette,
  FloatingProgressPill,
  FontCheckPage,
  ToolWorkspace,
  type ThemeMode,
} from "@filedit/ui";
import { appRegistry, jobRunner, licenseManager } from "./registry";
import type { WorkerOutboundMessage, WorkerRunMessage } from "./workers/tool.worker";

type RouteState =
  | { view: "home" }
  | { view: "tool"; toolId: string }
  | { view: "font-check" };

function parseInitialRoute(): RouteState {
  const path = window.location.pathname;
  if (path === "/dev/font-check") return { view: "font-check" };
  if (path.startsWith("/tool/")) {
    const id = path.slice("/tool/".length);
    if (appRegistry.getDescriptor(id)) {
      return { view: "tool", toolId: id };
    }
  }
  return { view: "home" };
}

function readStoredIds(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function App() {
  const { locale, t } = useI18n();
  const [route, setRoute] = useState<RouteState>(() => parseInitialRoute());
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem("filedit.theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // ignore
    }
    return "light";
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>(() => readStoredIds("filedit.recent"));
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readStoredIds("filedit.favorites"));

  // Per-tool transient state
  const [files, setFiles] = useState<File[]>([]);
  const [running, setRunning] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressMessage, setProgressMessage] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<FileRef[]>([]);
  const [summaryText, setSummaryText] = useState<string | null>(null);

  const fileStoreRef = useRef<FileStore | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const activeJobHandleRef = useRef<JobHandle<void> | null>(null);

  const getStore = useCallback(() => {
    if (!fileStoreRef.current) {
      fileStoreRef.current = createFileStore();
    }
    return fileStoreRef.current;
  }, []);

  useEffect(() => {
    initSafeSentry({ dsn: import.meta.env.VITE_SENTRY_DSN });
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#141312" : "#FAF9F6");
    try {
      window.localStorage.setItem("filedit.theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const onPop = () => setRoute(parseInitialRoute());
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      activeJobHandleRef.current?.cancel();
      workerRef.current?.terminate();
    };
  }, []);

  const navigate = useCallback((next: RouteState) => {
    setRoute(next);
    const url =
      next.view === "home"
        ? "/"
        : next.view === "font-check"
          ? "/dev/font-check"
          : `/tool/${next.toolId}`;
    window.history.pushState({}, "", url);
  }, []);

  const manifests = useMemo(() => appRegistry.getManifests(), []);

  const selectTool = useCallback(
    (toolId: string, preloadedFiles?: File[]) => {
      setError(null);
      setOutputs([]);
      setSummaryText(null);
      setFiles(preloadedFiles ?? []);
      setRecentIds((prev) => {
        const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 6);
        try {
          window.localStorage.setItem("filedit.recent", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      navigate({ view: "tool", toolId });
    },
    [navigate]
  );

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        window.localStorage.setItem("filedit.favorites", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const activeTool =
    route.view === "tool" ? appRegistry.getDescriptor(route.toolId) : undefined;

  const accessDecision = useMemo(() => {
    if (!activeTool) return { allowed: true as const };
    return licenseManager.canExecute(activeTool.manifest, files.length);
  }, [activeTool, files.length]);

  const handleRun = useCallback(
    (options: Record<string, unknown>) => {
      if (!activeTool) return;

      // Enforce LicenseManager upfront BEFORE executing (Rule 10 — never locks download after processing)
      const decision = licenseManager.canExecute(activeTool.manifest, files.length);
      if (!decision.allowed) {
        setError(
          decision.reason === "batch_limit_exceeded"
            ? t.freeBatchLimitNotice.replace("{limit}", String(decision.limit ?? 5))
            : t.proRequiredNotice
        );
        return;
      }

      const toolId = activeTool.manifest.id;
      const estimatedMemoryMB = activeTool.manifest.capabilities.estimatedMemoryMB ?? 64;
      setError(null);
      setOutputs([]);
      setSummaryText(null);
      setRunning(true);
      setProgressPercent(2);
      setProgressMessage(t.processing);

      if (!workerRef.current) {
        workerRef.current = new Worker(new URL("./workers/tool.worker.ts", import.meta.url), {
          type: "module",
        });
      }
      const worker = workerRef.current;
      const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const handle = jobRunner.enqueue<void>({
        id: jobId,
        estimatedMemoryMB,
        onProgress: (p) => {
          setProgressPercent(p.percent);
          if (p.message) setProgressMessage(p.message);
        },
        execute: async ({ signal, progress }) => {
          const payloadFiles = await Promise.all(
            files.map(async (f) => ({
              name: f.name,
              mime: f.type || "application/octet-stream",
              buffer: await f.arrayBuffer(),
            }))
          );
          if (signal.aborted) {
            throw new DOMException("Job cancelled", "AbortError");
          }

          await new Promise<void>((resolve, reject) => {
            const onAbort = () => {
              worker.postMessage({ type: "cancel", jobId });
              worker.removeEventListener("message", onMessage);
              reject(new DOMException("Job cancelled", "AbortError"));
            };

            const onMessage = async (event: MessageEvent<WorkerOutboundMessage>) => {
              const msg = event.data;
              if (msg.jobId !== jobId) return;

              if (msg.type === "progress") {
                progress(msg.progress);
                return;
              }

              signal.removeEventListener("abort", onAbort);
              worker.removeEventListener("message", onMessage);

              if (msg.type === "error") {
                reject(
                  msg.aborted
                    ? new DOMException(t.jobCancelled, "AbortError")
                    : new Error(msg.message)
                );
                return;
              }

              try {
                const store = getStore();
                const refs: FileRef[] = [];
                for (const out of msg.outputs) {
                  const ref = await store.put(out.name, out.mime, new Uint8Array(out.buffer));
                  refs.push(ref);
                }
                setOutputs(refs);
                setSummaryText(msg.summary ? msg.summary[locale] : null);
                resolve();
              } catch (storeErr) {
                reject(storeErr);
              }
            };

            signal.addEventListener("abort", onAbort, { once: true });
            worker.addEventListener("message", onMessage);

            const transfer: Transferable[] = payloadFiles.map((f) => f.buffer);
            const runMsg: WorkerRunMessage = {
              type: "run",
              jobId,
              toolId,
              files: payloadFiles,
              options,
              locale,
            };
            worker.postMessage(runMsg, transfer);
          });
        },
      });

      activeJobHandleRef.current = handle;
      void handle.promise
        .catch((err: unknown) => {
          const isAbort = err instanceof DOMException && err.name === "AbortError";
          setError(isAbort ? t.jobCancelled : err instanceof Error ? err.message : String(err));
        })
        .finally(() => {
          if (activeJobHandleRef.current?.id === jobId) {
            activeJobHandleRef.current = null;
            setRunning(false);
          }
        });
    },
    [activeTool, files, getStore, locale, t.freeBatchLimitNotice, t.jobCancelled, t.proRequiredNotice, t.processing]
  );

  const handleCancel = useCallback(() => {
    activeJobHandleRef.current?.cancel();
    activeJobHandleRef.current = null;
    setRunning(false);
    setError(t.jobCancelled);
  }, [t.jobCancelled]);

  const handleDownload = useCallback(
    async (ref: FileRef) => {
      const store = getStore();
      const bytes = await store.getBytes(ref);
      const ab = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer;
      const blob = new Blob([ab], { type: ref.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = ref.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    [getStore]
  );

  const handleContinue = useCallback(
    async (nextToolId: string, refs: FileRef[]) => {
      const store = getStore();
      const nextFiles: File[] = [];
      for (const ref of refs) {
        const bytes = await store.getBytes(ref);
        const ab = bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ) as ArrayBuffer;
        nextFiles.push(new File([ab], ref.name, { type: ref.mime }));
      }
      selectTool(nextToolId, nextFiles);
    },
    [getStore, selectTool]
  );

  const nextTools = useMemo(() => {
    if (!activeTool) return [];
    return appRegistry
      .matchMime("application/pdf")
      .map((d) => d.manifest)
      .filter((m) => m.id !== activeTool.manifest.id);
  }, [activeTool]);

  return (
    <AppShell
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
      onOpenPalette={() => setPaletteOpen(true)}
      onGoHome={() => navigate({ view: "home" })}
      onOpenFontCheck={() => navigate({ view: "font-check" })}
    >
      {route.view === "home" && (
        <BentoHome
          manifests={manifests}
          recentIds={recentIds}
          favoriteIds={favoriteIds}
          onToggleFavorite={toggleFavorite}
          onSelectTool={selectTool}
        />
      )}

      {route.view === "font-check" && <FontCheckPage onBack={() => navigate({ view: "home" })} />}

      {route.view === "tool" && activeTool && (
        <ToolWorkspace
          key={activeTool.manifest.id}
          manifest={activeTool.manifest}
          optionsSchema={activeTool.options}
          defaultOptions={activeTool.defaultOptions as Record<string, unknown>}
          accessDecision={accessDecision}
          files={files}
          onFilesChange={setFiles}
          running={running}
          error={error}
          outputs={outputs}
          summaryText={summaryText}
          nextTools={nextTools}
          onBack={() => navigate({ view: "home" })}
          onRun={handleRun}
          onDownload={(ref) => void handleDownload(ref)}
          onContinue={(nextId, refs) => void handleContinue(nextId, refs)}
        />
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        manifests={manifests}
        favorites={favoriteIds}
        onSelectTool={(id) => selectTool(id)}
      />

      <FloatingProgressPill
        visible={running}
        percent={progressPercent}
        message={progressMessage}
        onCancel={handleCancel}
      />
    </AppShell>
  );
}
