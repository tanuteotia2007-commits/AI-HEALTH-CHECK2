import { ANOMALY_MIN_BASELINE, ANOMALY_Z_THRESHOLD } from "./constants";
import { mean, stddev } from "./stats";

export interface AnomalyResult {
  isAnomaly: boolean;
  zScore: number | null;
}

// Flags a latency value when it is more than ANOMALY_Z_THRESHOLD standard deviations above the baseline mean.
// Returns no verdict (zScore null) when the baseline is too small or has no variation.
export function detectLatencyAnomaly(baseline: number[], latest: number): AnomalyResult {
  if (baseline.length < ANOMALY_MIN_BASELINE) return { isAnomaly: false, zScore: null };
  const avg = mean(baseline);
  const sd = stddev(baseline, avg);
  if (sd === 0) return { isAnomaly: false, zScore: null };
  const z = (latest - avg) / sd;
  return { isAnomaly: z >= ANOMALY_Z_THRESHOLD, zScore: Math.round(z * 100) / 100 };
}
