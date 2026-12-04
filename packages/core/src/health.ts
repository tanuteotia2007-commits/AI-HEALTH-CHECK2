import { MIN_SAMPLES_FOR_SCORE } from "./constants";

export interface HealthInputs {
  total: number;
  reachable: number; // received any HTTP response (SUCCESS or HTTP_ERROR)
  successful: number; // met expected status codes
  avgLatencyMs: number | null;
  latencyThresholdMs: number;
}

// Weighted score 0-100: availability 50%, latency 30%, error rate 20%. Each component is 0-1.
// Availability = reachable share. Error rate component = 1 - share of checks that were not successful.
// Latency component = 1 when average is within threshold, falling linearly to 0 at 2x the threshold.
// Returns null when there is not enough data to score honestly.
export function calculateHealthScore(input: HealthInputs): number | null {
  if (input.total < MIN_SAMPLES_FOR_SCORE || input.avgLatencyMs === null) return null;

  const availability = input.reachable / input.total;
  const errorComponent = input.successful / input.total;
  const latencyComponent =
    input.avgLatencyMs <= input.latencyThresholdMs
      ? 1
      : Math.max(0, 1 - (input.avgLatencyMs - input.latencyThresholdMs) / input.latencyThresholdMs);

  const score = availability * 50 + latencyComponent * 30 + errorComponent * 20;
  return Math.round(score * 10) / 10;
}
