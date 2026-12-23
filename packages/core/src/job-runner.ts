import type { ProgressEvent } from "@filedit/plugin-sdk";

export function computeWorkerPoolSize(hardwareConcurrency?: number): number {
  const cores =
    hardwareConcurrency ??
    (typeof navigator !== "undefined" && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 4);
  return Math.max(1, Math.min(cores - 1, 4));
}

export interface JobDescriptor<T> {
  id: string;
  estimatedMemoryMB: number;
  onProgress?: (p: ProgressEvent) => void;
  execute: (ctx: { signal: AbortSignal; progress: (p: ProgressEvent) => void }) => Promise<T>;
}

export interface JobHandle<T> {
  id: string;
  promise: Promise<T>;
  cancel: () => void;
}

interface InternalJob {
  id: string;
  estimatedMemoryMB: number;
  controller: AbortController;
  started: boolean;
  start: () => void;
  reject: (reason: unknown) => void;
}

/**
 * Memory-aware concurrent JobRunner with AbortSignal cancellation and progress reporting.
 */
export class JobRunner {
  private readonly maxConcurrent: number;
  private readonly maxMemoryMB: number;
  private activeCount = 0;
  private activeMemoryMB = 0;
  private readonly queue: InternalJob[] = [];
  private readonly jobs = new Map<string, InternalJob>();

  constructor(options?: { maxConcurrent?: number; maxMemoryMB?: number }) {
    this.maxConcurrent = options?.maxConcurrent ?? computeWorkerPoolSize();
    this.maxMemoryMB = options?.maxMemoryMB ?? 512;
  }

  get stats() {
    return {
      maxConcurrent: this.maxConcurrent,
      maxMemoryMB: this.maxMemoryMB,
      activeCount: this.activeCount,
      activeMemoryMB: this.activeMemoryMB,
      queuedCount: this.queue.length,
    };
  }

  enqueue<T>(descriptor: JobDescriptor<T>): JobHandle<T> {
    const controller = new AbortController();
    const estimated = Math.max(1, descriptor.estimatedMemoryMB);

    const promise = new Promise<T>((resolve, reject) => {
      const internal: InternalJob = {
        id: descriptor.id,
        estimatedMemoryMB: estimated,
        controller,
        started: false,
        reject,
        start: () => {
          internal.started = true;
          this.activeCount += 1;
          this.activeMemoryMB += estimated;

          descriptor
            .execute({
              signal: controller.signal,
              progress: (p) => {
                if (!controller.signal.aborted) {
                  descriptor.onProgress?.(p);
                }
              },
            })
            .then(
              (result) => {
                if (controller.signal.aborted) {
                  reject(new DOMException("Job cancelled", "AbortError"));
                } else {
                  resolve(result);
                }
              },
              (err) => reject(err)
            )
            .finally(() => {
              this.activeCount -= 1;
              this.activeMemoryMB -= estimated;
              this.jobs.delete(descriptor.id);
              this.drain();
            });
        },
      };

      this.jobs.set(descriptor.id, internal);
      this.queue.push(internal);
      this.drain();
    });

    return {
      id: descriptor.id,
      promise,
      cancel: () => this.cancel(descriptor.id),
    };
  }

  cancel(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job) return false;
    job.controller.abort();
    if (!job.started) {
      const idx = this.queue.indexOf(job);
      if (idx >= 0) this.queue.splice(idx, 1);
      this.jobs.delete(id);
      job.reject(new DOMException("Job cancelled", "AbortError"));
    }
    return true;
  }

  private drain(): void {
    let i = 0;
    while (i < this.queue.length && this.activeCount < this.maxConcurrent) {
      const job = this.queue[i]!;
      const fitsMemory =
        this.activeCount === 0 || this.activeMemoryMB + job.estimatedMemoryMB <= this.maxMemoryMB;
      if (fitsMemory) {
        this.queue.splice(i, 1);
        job.start();
      } else {
        i += 1;
      }
    }
  }
}
