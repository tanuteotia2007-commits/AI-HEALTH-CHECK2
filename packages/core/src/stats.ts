export function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function stddev(values: number[], avg = mean(values)): number {
  const variance = values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

// Nearest-rank percentile. Input must be sorted ascending.
export function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

export interface LatencySummary {
  count: number;
  min: number | null;
  max: number | null;
  avg: number | null;
  p95: number | null;
  p99: number | null;
}

export function summarizeLatency(values: number[]): LatencySummary {
  if (values.length === 0) return { count: 0, min: null, max: null, avg: null, p95: null, p99: null };
  const sorted = [...values].sort((a, b) => a - b);
  return {
    count: sorted.length,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg: Math.round(mean(sorted) * 10) / 10,
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
  };
}
