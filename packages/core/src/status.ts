export type HealthStatus = "UNKNOWN" | "HEALTHY" | "DEGRADED" | "DOWN";

export interface StatusInput {
  success: boolean;
  responseTimeMs: number;
  latencyThresholdMs: number;
  consecutiveFailures: number; // already includes this check
  failureThreshold: number;
}

// Status rules:
// - Success within latency threshold: HEALTHY. Success but slow: DEGRADED.
// - Failure below the consecutive threshold: DEGRADED. At or above it: DOWN.
export function deriveStatus(input: StatusInput): HealthStatus {
  if (input.success) {
    return input.responseTimeMs > input.latencyThresholdMs ? "DEGRADED" : "HEALTHY";
  }
  return input.consecutiveFailures >= input.failureThreshold ? "DOWN" : "DEGRADED";
}
