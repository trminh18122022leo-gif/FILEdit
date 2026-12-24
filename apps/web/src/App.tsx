import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createFileStore,
  initSafeSentry,
  type JobHandle,
  type LicenseState,
  type TaskHistoryEntry,
} from "@filedit/core";
import { useI18n } from "@filedit/i18n";
import type { FileRef, FileStore } from "@filedit/plugin-sdk";
import {
  AppShell,
  BentoHome,
  CommandPalette,
  FloatingProgressPill,
  FontCheckPage,
  HistoryDrawer,
  PricingView,
  ScreenCaptureModal,
  ToolWorkspace,
  type ThemeMode,
} from "@filedit/ui";
import { captureScreenUniversal, copyOutputToClipboard, saveQuickAtomic } from "./desktop-bridge";
import {
  appRegistry,
  jobRunner,
  licenseManager,
  presetStore,
  taskHistoryStore,
  webLicenseProvider,
} from "./registry";
import type { WorkerOutboundMessage, WorkerRunMessage } from "./workers/tool.worker";

type RouteState =
  | { view: "home" }
  | { view: "tool"; toolId: string }
  | { view: "pricing" }
  | { view: "font-check" };

function parseInitialRoute(): RouteState {
  const path = window.location.pathname;
  if (path === "/dev/font-check") return { view: "font-check" };
  if (path === "/pricing") return { view: "pricing" };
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<TaskHistoryEntry[]>(() =>
    taskHistoryStore.list()
  );
  const [licenseState, setLicenseState] = useState<LicenseState>(() => licenseManager.getState());
  const [recentIds, setRecentIds] = useState<string[]>(() => readStoredIds("filedit.recent"));
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readStoredIds("filedit.favorites"));
  const [toast, setToast] = useState<string | null>(null);
  const [presetVersion, setPresetVersion] = useState(0);

  // Per-tool transient state
  const [files, setFiles] = useState<File[]>([]);
  const [running, setRunning] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressMessage, setProgressMessage] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<FileRef[]>([]);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [outputMetadata, setOutputMetadata] = useState<Record<string, unknown> | undefined>(
    undefined
  );
  const [warnings, setWarnings] = useState<string[]>([]);

  const fileStoreRef = useRef<FileStore | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const activeJobHandleRef = useRef<JobHandle<void> | null>(null);
  const outputsRef = useRef<FileRef[]>([]);
  const sourcePathRef = useRef<string | undefined>(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const getStore = useCallback(() => {
    if (!fileStoreRef.current) {
      fileStoreRef.current = createFileStore();
    }
    return fileStoreRef.current;
  }, []);

  const disposeOutputs = useCallback(
    async (refs: FileRef[]) => {
      if (refs.length === 0) return;
      const store = fileStoreRef.current;
      if (!store) return;
      for (const ref of refs) {
        try {
          await store.delete(ref);
        } catch {
          // already removed
        }
      }
    },
    []
  );

  useEffect(() => {
    outputsRef.current = outputs;
  }, [outputs]);

  useEffect(() => {
    initSafeSentry({ dsn: import.meta.env.VITE_SENTRY_DSN });
    void licenseManager.syncProviders().then(setLicenseState);
    // Clean orphaned OPFS / Tauri temp files from prior sessions on startup (P2-P1-02)
    void getStore().clear().catch(() => {});
    // Capture Desktop launch file path if opened via Windows 11 Explorer / context menu (P2-P1-03)
    if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in (window as unknown as Record<string, unknown>)) {
      void import("@tauri-apps/api/core").then(async ({ invoke }) => {
        try {
          const payload = await invoke<{ files?: string[] }>("get_launch_files");
          if (payload?.files?.[0]) {
            sourcePathRef.current = payload.files[0];
          }
        } catch {
          // ignore if unavailable
        }
      });
    }
    const onBeforeUnload = () => {
      activeJobHandleRef.current?.cancel();
      workerRef.current?.terminate();
      workerRef.current = null;
      void fileStoreRef.current?.clear().catch(() => {});
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [getStore]);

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
        : next.view === "pricing"
          ? "/pricing"
          : next.view === "font-check"
            ? "/dev/font-check"
            : `/tool/${next.toolId}`;
    window.history.pushState({}, "", url);
  }, []);

  const manifests = useMemo(() => appRegistry.getManifests(), []);

  const selectTool = useCallback(
    (toolId: string, preloadedFiles?: File[]) => {
      if (outputsRef.current.length > 0) {
        void disposeOutputs(outputsRef.current);
      }
      setError(null);
      setOutputs([]);
      setSummaryText(null);
      setOutputMetadata(undefined);
      setWarnings([]);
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
    [disposeOutputs, navigate]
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
    // Re-evaluate when license tier/expiry changes
    void licenseState.tier;
    return licenseManager.canExecute(activeTool.manifest, files.length);
  }, [activeTool, files.length, licenseState.tier]);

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
      const startedAt = Date.now();
      if (outputsRef.current.length > 0) {
        void disposeOutputs(outputsRef.current);
      }
      setError(null);
      setOutputs([]);
      setSummaryText(null);
      setOutputMetadata(undefined);
      setWarnings([]);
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
                let totalOutBytes = 0;
                for (const out of msg.outputs) {
                  const ref = await store.put(out.name, out.mime, new Uint8Array(out.buffer));
                  refs.push(ref);
                  totalOutBytes += ref.size;
                }
                setOutputs(refs);
                setSummaryText(msg.summary ? msg.summary[locale] : null);
                setOutputMetadata(msg.metadata);
                setWarnings(msg.warnings ?? []);
                taskHistoryStore.record({
                  toolId,
                  inputCount: files.length,
                  outputCount: refs.length,
                  totalOutputBytes: totalOutBytes,
                  durationMs: Date.now() - startedAt,
                  status: "done",
                });
                setHistoryEntries(taskHistoryStore.list());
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
    [
      activeTool,
      disposeOutputs,
      files,
      getStore,
      locale,
      t.freeBatchLimitNotice,
      t.jobCancelled,
      t.proRequiredNotice,
      t.processing,
    ]
  );

  const handleCancel = useCallback(() => {
    activeJobHandleRef.current?.cancel();
    activeJobHandleRef.current = null;
    // Terminate worker immediately to reclaim any in-flight WASM/PDF memory (P1-P1-02)
    workerRef.current?.terminate();
    workerRef.current = null;
    if (outputsRef.current.length > 0) {
      void disposeOutputs(outputsRef.current);
      setOutputs([]);
    }
    setRunning(false);
    setError(t.jobCancelled);
  }, [disposeOutputs, t.jobCancelled]);

  const handleDownload = useCallback(
    async (ref: FileRef) => {
      await saveQuickAtomic(getStore(), ref, sourcePathRef.current);
    },
    [getStore]
  );

  const handleCopy = useCallback(
    async (ref: FileRef) => {
      const res = await copyOutputToClipboard(getStore(), ref);
      showToast(res.message);
    },
    [getStore, showToast]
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
    const targetMime = outputs[0]?.mime || "application/pdf";
    const preferredOrder = [
      "pdf.rotate",
      "pdf.watermark",
      "pdf.split",
      "pdf.page-numbers",
      "pdf.bookmarks",
      "security.protect",
      "security.unlock",
      "optimize.repair",
      "convert.pdf2img",
      "convert.img2pdf",
    ];
    const rank = (id: string) => {
      const idx = preferredOrder.indexOf(id);
      return idx === -1 ? 999 : idx;
    };
    return appRegistry
      .matchMime(targetMime)
      .map((d) => d.manifest)
      .filter((m) => m.id !== activeTool.manifest.id)
      .sort((a, b) => rank(a.id) - rank(b.id))
      .slice(0, 8);
  }, [activeTool, outputs]);

  const savedDefaultPreset = useMemo(
    () => (activeTool ? presetStore.getDefault(activeTool.manifest.id) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTool, presetVersion]
  );

  const namedPresets = useMemo(
    () => (activeTool ? presetStore.listNamed(activeTool.manifest.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTool, presetVersion]
  );

  const handleActivateKey = useCallback(async (token: string) => {
    const res = await webLicenseProvider.activate(token);
    if (!res.ok) return res;
    licenseManager.setState(res.state);
    setLicenseState(licenseManager.getState());
    return { ok: true as const };
  }, []);

  return (
    <AppShell
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
      onOpenPalette={() => setPaletteOpen(true)}
      onGoHome={() => {
        if (outputsRef.current.length > 0) {
          void disposeOutputs(outputsRef.current);
          setOutputs([]);
        }
        navigate({ view: "home" });
      }}
      onOpenFontCheck={() => navigate({ view: "font-check" })}
      onOpenHistory={() => setHistoryOpen(true)}
      onOpenCapture={() => setCaptureOpen(true)}
      onOpenPricing={() => navigate({ view: "pricing" })}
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

      {route.view === "pricing" && (
        <PricingView
          licenseState={licenseState}
          onBack={() => navigate({ view: "home" })}
          onActivateKey={handleActivateKey}
        />
      )}

      {route.view === "tool" && activeTool && (
        <ToolWorkspace
          key={activeTool.manifest.id}
          manifest={activeTool.manifest}
          optionsSchema={activeTool.options}
          defaultOptions={activeTool.defaultOptions as Record<string, unknown>}
          savedDefaultPreset={savedDefaultPreset}
          namedPresets={namedPresets}
          canUseAdvancedPresets={licenseManager.canUseAdvancedPresets().allowed}
          accessDecision={accessDecision}
          files={files}
          onFilesChange={setFiles}
          running={running}
          error={error}
          outputs={outputs}
          summaryText={summaryText}
          outputMetadata={outputMetadata}
          warnings={warnings}
          nextTools={nextTools}
          onBack={() => navigate({ view: "home" })}
          onRun={handleRun}
          onDownload={(ref) => void handleDownload(ref)}
          onCopyToClipboard={handleCopy}
          onSaveDefaultPreset={(opts) => {
            presetStore.saveDefault(activeTool.manifest.id, opts);
            setPresetVersion((v) => v + 1);
          }}
          onResetDefaultPreset={() => {
            presetStore.clearDefault(activeTool.manifest.id);
            setPresetVersion((v) => v + 1);
          }}
          onOpenPricing={() => navigate({ view: "pricing" })}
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

      <HistoryDrawer
        open={historyOpen}
        entries={historyEntries}
        onClose={() => setHistoryOpen(false)}
        onClearAll={() => {
          taskHistoryStore.clear();
          setHistoryEntries([]);
        }}
        onOpenTool={(id) => selectTool(id)}
      />

      <ScreenCaptureModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onCapture={async (opts) => {
          const captured = await captureScreenUniversal(opts);
          if (opts.format === "pdf") {
            selectTool("pdf.watermark", [captured]);
          } else {
            selectTool("convert.img2pdf", [captured]);
          }
          showToast("Đã chụp màn hình và nạp sẵn vào không gian làm việc!");
        }}
      />

      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 56,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 90,
            padding: "9px 16px",
            borderRadius: "var(--radius-pill)",
            background: "var(--text-primary)",
            color: "var(--bg-canvas)",
            fontSize: 12,
            fontWeight: 600,
            boxShadow: "var(--shadow-lg)",
          }}
        >
          {toast}
        </div>
      )}

      <FloatingProgressPill
        visible={running}
        percent={progressPercent}
        message={progressMessage}
        onCancel={handleCancel}
      />
    </AppShell>
  );
}
