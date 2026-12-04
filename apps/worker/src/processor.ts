import { decryptSecret, runHttpCheck, type CheckResult } from "@observatory/core";
import { db } from "./db";
import { recordCheck, type MonitoredEndpoint } from "./evaluate";

interface StoredHeader {
  name: string;
  value: string;
}

// Runs the check with retries. Retries only happen for transient outcomes. Blocked targets are never retried.
// Only the final outcome is recorded, so retries cannot inflate uptime or failure counts.
async function attemptCheck(
  request: Omit<Parameters<typeof runHttpCheck>[0], "headers">,
  headers: Record<string, string>,
  retryCount: number,
): Promise<{ result: CheckResult; attempts: number }> {
  let attempts = 0;
  let result: CheckResult | undefined;
  while (attempts <= retryCount) {
    attempts += 1;
    result = await runHttpCheck({ ...request, headers });
    if (result.outcome === "SUCCESS" || result.outcome === "BLOCKED") break;
  }
  if (!result) throw new Error("Check produced no result.");
  return { result, attempts };
}

export async function processCheck(endpointId: string): Promise<void> {
  const endpoint = await db.endpoint.findUnique({
    where: { id: endpointId },
    select: {
      id: true,
      userId: true,
      name: true,
      url: true,
      method: true,
      body: true,
      expectedStatusCodes: true,
      timeoutMs: true,
      retryCount: true,
      latencyThresholdMs: true,
      consecutiveFailureThreshold: true,
      headersEncrypted: true,
      isEnabled: true,
      isPaused: true,
    },
  });

  // Deleted, paused or disabled since the job was scheduled: nothing to do.
  if (!endpoint || !endpoint.isEnabled || endpoint.isPaused) return;

  // A decryption failure is a monitoring infrastructure error: it throws, is logged as a job failure,
  // and does not write a health check, so it cannot be mistaken for endpoint downtime.
  const storedHeaders: StoredHeader[] = endpoint.headersEncrypted
    ? JSON.parse(decryptSecret(endpoint.headersEncrypted))
    : [];
  const headers = Object.fromEntries(storedHeaders.map((header) => [header.name, header.value]));

  const { result, attempts } = await attemptCheck(
    {
      url: endpoint.url,
      method: endpoint.method,
      body: endpoint.body,
      timeoutMs: endpoint.timeoutMs,
      expectedStatusCodes: endpoint.expectedStatusCodes,
},
    headers,
    endpoint.retryCount,
  );

  const monitored: MonitoredEndpoint = {
    id: endpoint.id,
    userId: endpoint.userId,
    name: endpoint.name,
    latencyThresholdMs: endpoint.latencyThresholdMs,
    consecutiveFailureThreshold: endpoint.consecutiveFailureThreshold,
  };
  await recordCheck(monitored, result, attempts);
}
