import { deriveStatus, detectLatencyAnomaly, type CheckResult } from "@observatory/core";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { log } from "./logger";

export interface MonitoredEndpoint {
  id: string;
  userId: string;
  name: string;
  latencyThresholdMs: number;
  consecutiveFailureThreshold: number;
}

type Tx = Prisma.TransactionClient;
type AlertSeverity = "INFO" | "WARNING" | "CRITICAL";
type AlertKind = "ENDPOINT_DOWN" | "CONSECUTIVE_FAILURES" | "LATENCY_THRESHOLD" | "ANOMALY_LATENCY" | "ENDPOINT_RECOVERED";

const ANOMALY_BASELINE_SIZE = 100;

// Writes one check and updates status, incidents and alerts in a single transaction.
// A Postgres advisory lock per endpoint serializes evaluations, so two workers cannot open duplicate incidents.
export async function recordCheck(endpoint: MonitoredEndpoint, result: CheckResult, attempts: number): Promise<void> {
  const success = result.outcome === "SUCCESS";

  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${endpoint.id}))`;

      const current = await tx.endpoint.findUnique({
        where: { id: endpoint.id },
        select: { currentStatus: true, consecutiveFailures: true, isEnabled: true, isPaused: true },
      });
      if (!current || !current.isEnabled || current.isPaused) return;

      const consecutiveFailures = success ? 0 : current.consecutiveFailures + 1;
      const nextStatus = deriveStatus({
        success,
        responseTimeMs: result.responseTimeMs,
        latencyThresholdMs: endpoint.latencyThresholdMs,
        consecutiveFailures,
        failureThreshold: endpoint.consecutiveFailureThreshold,
      });

      await tx.healthCheck.create({
        data: {
          endpointId: endpoint.id,
          outcome: result.outcome,
          statusCode: result.statusCode,
          responseTimeMs: result.responseTimeMs,
          responseSizeBytes: result.responseSizeBytes,
          attempts,
          errorMessage: result.errorMessage,
        },
      });

      await tx.endpoint.update({
        where: { id: endpoint.id },
        data: { currentStatus: nextStatus, consecutiveFailures, lastCheckedAt: new Date() },
      });

      await applyIncidentAndAlertRules(tx, endpoint, {
        previous: current.currentStatus,
        next: nextStatus,
        result,
        consecutiveFailures,
      });
    },
    { timeout: 20_000 },
  );

  log("info", "check.recorded", { endpointId: endpoint.id, outcome: result.outcome, attempts });
}

async function applyIncidentAndAlertRules(
  tx: Tx,
  endpoint: MonitoredEndpoint,
  ctx: { previous: string; next: string; result: CheckResult; consecutiveFailures: number },
) {
  const { next, result, consecutiveFailures } = ctx;
  const success = result.outcome === "SUCCESS";
  const open = await tx.incident.findFirst({
    where: { endpointId: endpoint.id, state: { not: "RESOLVED" } },
  });

  // Recovery: back to healthy closes the incident and any open alerts for this endpoint.
  if (next === "HEALTHY") {
    await tx.alert.updateMany({
      where: { endpointId: endpoint.id, resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
    if (open) {
      await tx.incident.update({ where: { id: open.id }, data: { state: "RESOLVED", resolvedAt: new Date() } });
      await tx.incidentEvent.create({ data: { incidentId: open.id, message: "Endpoint recovered." } });
      await raiseAlert(tx, endpoint, "ENDPOINT_RECOVERED", "INFO", "Endpoint recovered and is healthy again.", open.id);
    }
  }

  // Opening, escalating or improving an incident.
  if (next === "DEGRADED" || next === "DOWN") {
    if (!open) {
      const incident = await tx.incident.create({
        data: { userId: endpoint.userId, endpointId: endpoint.id, state: next },
      });
      await tx.incidentEvent.create({
        data: { incidentId: incident.id, message: `Incident opened as ${next}. ${describe(result)}` },
      });
    } else if (open.state !== next) {
      await tx.incident.update({ where: { id: open.id }, data: { state: next } });
      await tx.incidentEvent.create({
        data: { incidentId: open.id, message: `Incident state changed from ${open.state} to ${next}. ${describe(result)}` },
      });
    }
  }

  // Alerts for the new condition. Duplicate open alerts of the same type are skipped.
  const incidentId = (open?.id ?? null) as string | null;
  if (next === "DOWN") {
    await raiseAlert(tx, endpoint, "ENDPOINT_DOWN", "CRITICAL", `Endpoint is down after ${consecutiveFailures} consecutive failures.`, incidentId);
  } else if (next === "DEGRADED" && !success) {
    await raiseAlert(
      tx,
      endpoint,
      "CONSECUTIVE_FAILURES",
      "WARNING",
      `Failure ${consecutiveFailures} of ${endpoint.consecutiveFailureThreshold}. ${describe(result)}`,
      incidentId,
    );
  } else if (next === "DEGRADED" && success) {
    await raiseAlert(
      tx,
      endpoint,
      "LATENCY_THRESHOLD",
      "WARNING",
      `Response time ${result.responseTimeMs} ms exceeds threshold ${endpoint.latencyThresholdMs} ms.`,
      incidentId,
    );
  }

  // Statistical latency anomaly against the recent successful baseline (see core/anomaly.ts).
  if (success) {
    const baseline = await tx.healthCheck.findMany({
      where: { endpointId: endpoint.id, outcome: "SUCCESS" },
      orderBy: { checkedAt: "desc" },
      take: ANOMALY_BASELINE_SIZE,
      select: { responseTimeMs: true },
    });
    const anomaly = detectLatencyAnomaly(
      baseline.map((row: { responseTimeMs: number }) => row.responseTimeMs).slice(1),
      result.responseTimeMs,
    );
    if (anomaly.isAnomaly) {
      await raiseAlert(
        tx,
        endpoint,
        "ANOMALY_LATENCY",
        "WARNING",
        `Latency ${result.responseTimeMs} ms is an outlier (z-score ${anomaly.zScore}) against the recent baseline.`,
        incidentId,
      );
    }
  }
}

async function raiseAlert(
  tx: Tx,
  endpoint: MonitoredEndpoint,
  type: AlertKind,
  severity: AlertSeverity,
  message: string,
  incidentId: string | null,
) {
  if (type !== "ENDPOINT_RECOVERED") {
    const existing = await tx.alert.findFirst({
      where: { endpointId: endpoint.id, type, resolvedAt: null },
      select: { id: true },
    });
    if (existing) return;
  }
  await tx.alert.create({
    data: { userId: endpoint.userId, endpointId: endpoint.id, type, severity, message, incidentId },
  });
}

function describe(result: CheckResult): string {
  const status = result.statusCode ? `HTTP ${result.statusCode}` : result.outcome;
  return result.errorMessage ? `${status}: ${result.errorMessage}` : status;
}
