import { MemoryFileStore, PluginRegistry } from "@filedit/core";
import type { FileRef, Locale, ProgressEvent } from "@filedit/plugin-sdk";
import { convertToolDescriptors } from "@filedit/tools-convert/manifests";
import { mediaToolDescriptors } from "@filedit/tools-media/manifests";
import { ocrToolDescriptors } from "@filedit/tools-ocr/manifests";
import { optimizeToolDescriptors } from "@filedit/tools-optimize/manifests";
import { pdfToolDescriptors } from "@filedit/tools-pdf/manifests";
import { securityToolDescriptors } from "@filedit/tools-security/manifests";

export interface WorkerInputFile {
  name: string;
  mime: string;
  buffer: ArrayBuffer;
}

export interface WorkerRunMessage {
  type: "run";
  jobId: string;
  toolId: string;
  files: WorkerInputFile[];
  options: Record<string, unknown>;
  locale: Locale;
}

export interface WorkerCancelMessage {
  type: "cancel";
  jobId: string;
}

export type WorkerOutboundMessage =
  | { type: "progress"; jobId: string; progress: ProgressEvent }
  | {
      type: "done";
      jobId: string;
      outputs: Array<{ name: string; mime: string; buffer: ArrayBuffer }>;
      summary?: { vi: string; en: string };
      warnings?: string[];
      metadata?: Record<string, unknown>;
    }
  | { type: "error"; jobId: string; message: string; aborted?: boolean };

/**
 * Dynamic package-level registry dispatch (Rule 1 — Plugin-Only).
 * ZERO hardcoded `if (toolId === ...)` branches: adding a tool to a package automatically enables it.
 */
const workerRegistry = new PluginRegistry()
  .registerPackage(pdfToolDescriptors, () =>
    import("@filedit/tools-pdf").then((m) => m.pdfPlugins)
  )
  .registerPackage(securityToolDescriptors, () =>
    import("@filedit/tools-security").then((m) => m.securityPlugins)
  )
  .registerPackage(optimizeToolDescriptors, () =>
    import("@filedit/tools-optimize").then((m) => m.optimizePlugins)
  )
  .registerPackage(convertToolDescriptors, () =>
    import("@filedit/tools-convert").then((m) => m.convertPlugins)
  )
  .registerPackage(ocrToolDescriptors, () =>
    import("@filedit/tools-ocr").then((m) => m.ocrPlugins)
  )
  .registerPackage(mediaToolDescriptors, () =>
    import("@filedit/tools-media").then((m) => m.mediaPlugins)
  );

const activeControllers = new Map<string, AbortController>();

self.addEventListener("message", (event: MessageEvent<WorkerRunMessage | WorkerCancelMessage>) => {
  const msg = event.data;
  if (msg.type === "cancel") {
    activeControllers.get(msg.jobId)?.abort();
    return;
  }

  if (msg.type !== "run") return;

  const controller = new AbortController();
  activeControllers.set(msg.jobId, controller);

  void (async () => {
    const store = new MemoryFileStore();
    try {
      const plugin = await workerRegistry.resolve(msg.toolId);
      const inputRefs: FileRef[] = [];
      for (const f of msg.files) {
        const ref = await store.put(f.name, f.mime, new Uint8Array(f.buffer));
        inputRefs.push(ref);
      }

      const result = await plugin.run(
        {
          signal: controller.signal,
          progress: (p) => {
            const outbound: WorkerOutboundMessage = {
              type: "progress",
              jobId: msg.jobId,
              progress: p,
            };
            self.postMessage(outbound);
          },
          log: () => {},
          files: store,
          locale: msg.locale,
        },
        inputRefs,
        msg.options
      );

      const outputs: Array<{ name: string; mime: string; buffer: ArrayBuffer }> = [];
      const transfer: Transferable[] = [];
      for (const outRef of result.outputs) {
        const bytes = await store.getBytes(outRef);
        const ab = bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ) as ArrayBuffer;
        outputs.push({ name: outRef.name, mime: outRef.mime, buffer: ab });
        transfer.push(ab);
      }

      const doneMsg: WorkerOutboundMessage = {
        type: "done",
        jobId: msg.jobId,
        outputs,
        summary: result.summary,
        warnings: result.warnings,
        metadata: result.metadata,
      };
      (self as unknown as Worker).postMessage(doneMsg, transfer);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      const errMsg: WorkerOutboundMessage = {
        type: "error",
        jobId: msg.jobId,
        message: err instanceof Error ? err.message : String(err),
        aborted: isAbort,
      };
      self.postMessage(errMsg);
    } finally {
      await store.clear();
      activeControllers.delete(msg.jobId);
    }
  })();
});
