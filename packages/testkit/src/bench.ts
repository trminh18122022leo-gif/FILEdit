export interface BenchmarkResult {
  name: string;
  iterations: number;
  minMs: number;
  avgMs: number;
  p95Ms: number;
  rssStartMB: number;
  rssEndMB: number;
  rssGrowthPercent: number;
}

export async function runBenchmark(
  name: string,
  fn: () => Promise<void> | void,
  iterations = 5
): Promise<BenchmarkResult> {
  const samples: number[] = [];
  const rssStart = process.memoryUsage().rss;

  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    await fn();
    samples.push(performance.now() - t0);
  }

  const rssEnd = process.memoryUsage().rss;
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));

  return {
    name,
    iterations,
    minMs: Number((sorted[0] ?? 0).toFixed(2)),
    avgMs: Number((sum / sorted.length).toFixed(2)),
    p95Ms: Number((sorted[p95Idx] ?? 0).toFixed(2)),
    rssStartMB: Number((rssStart / (1024 * 1024)).toFixed(2)),
    rssEndMB: Number((rssEnd / (1024 * 1024)).toFixed(2)),
    rssGrowthPercent:
      rssStart > 0 ? Number((((rssEnd - rssStart) / rssStart) * 100).toFixed(2)) : 0,
  };
}
