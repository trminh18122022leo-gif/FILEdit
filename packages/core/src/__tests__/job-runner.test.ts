import { describe, expect, it } from "vitest";
import { computeWorkerPoolSize, JobRunner } from "../job-runner";

describe("JobRunner & Worker Pool sizing", () => {
  it("caps worker pool size at min(cores - 1, 4)", () => {
    expect(computeWorkerPoolSize(1)).toBe(1);
    expect(computeWorkerPoolSize(2)).toBe(1);
    expect(computeWorkerPoolSize(4)).toBe(3);
    expect(computeWorkerPoolSize(8)).toBe(4);
    expect(computeWorkerPoolSize(16)).toBe(4);
  });

  it("respects memory concurrency limit and reports progress", async () => {
    const runner = new JobRunner({ maxConcurrent: 4, maxMemoryMB: 100 });
    let runningNow = 0;
    let peakRunning = 0;
    const progressSeen: number[] = [];

    const makeJob = (id: string) =>
      runner.enqueue({
        id,
        estimatedMemoryMB: 60,
        onProgress: (p) => progressSeen.push(p.percent),
        execute: async ({ progress }) => {
          runningNow += 1;
          peakRunning = Math.max(peakRunning, runningNow);
          progress({ percent: 50 });
          await new Promise((r) => setTimeout(r, 25));
          progress({ percent: 100 });
          runningNow -= 1;
          return id;
        },
      });

    const results = await Promise.all([makeJob("a").promise, makeJob("b").promise]);
    expect(results).toEqual(["a", "b"]);
    // 60 + 60 = 120 > 100MB budget, so jobs must serialize
    expect(peakRunning).toBe(1);
    expect(progressSeen).toEqual([50, 100, 50, 100]);
  });

  it("cancels both queued and running jobs cleanly via AbortSignal", async () => {
    const runner = new JobRunner({ maxConcurrent: 1, maxMemoryMB: 200 });
    let abortedSeen = false;

    const first = runner.enqueue({
      id: "first",
      estimatedMemoryMB: 50,
      execute: async ({ signal }) =>
        new Promise<string>((resolve, reject) => {
          const timer = setTimeout(() => resolve("done"), 200);
          signal.addEventListener("abort", () => {
            abortedSeen = true;
            clearTimeout(timer);
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    });

    const second = runner.enqueue({
      id: "second",
      estimatedMemoryMB: 50,
      execute: async () => "never",
    });

    second.cancel();
    first.cancel();

    await expect(second.promise).rejects.toThrow();
    await expect(first.promise).rejects.toThrow();
    expect(abortedSeen).toBe(true);
    expect(runner.stats.activeCount).toBe(0);
    expect(runner.stats.queuedCount).toBe(0);
  });
});
