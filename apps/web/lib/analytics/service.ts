import { calculateHealthScore, summarizeLatency } from "@observatory/core";
import { RANGE_MS, type RangeKey } from "@observatory/shared";
import { db } from "@/lib/db";

type CheckRow = { outcome: string; statusCode: number | null; responseTimeMs: number; checkedAt: Date };

const round = (value: number) => Math.round(value * 10) / 10;
const MAX_ROWS = 50_000;
const SERIES_BUCKETS = 120;

// Metrics are computed from stored rows only. Empty input yields nulls, never invented numbers.
export function summarizeChecks(rows: CheckRow[], latencyThresholdMs: number) {
  const total = rows.length;
  const successful = rows.filter((row) => row.outcome === "SUCCESS").length;
  const reachable = rows.filter((row) => row.outcome === "SUCCESS" || row.outcome === "HTTP_ERROR");
  const latency = summarizeLatency(reachable.map((row) => row.responseTimeMs));

  return {
    total,
    successful,
    uptimePercent: total ? round((successful / total) * 100) : null,
    errorRatePercent: total ? round(((total - successful) / total) * 100) : null,
    latency,
    healthScore: calculateHealthScore({
      total,
      reachable: reachable.length,
      successful,
      avgLatencyMs: latency.avg,
      latencyThresholdMs,
    }),
  };
}

function buildSeries(rows: CheckRow[], start: number, end: number) {
  const width = (end - start) / SERIES_BUCKETS;
  const buckets = Array.from({ length: SERIES_BUCKETS }, () => ({ sum: 0, count: 0, failures: 0 }));
  for (const row of rows) {
    const index = Math.min(SERIES_BUCKETS - 1, Math.floor((row.checkedAt.getTime() - start) / width));
    const bucket = buckets[index];
    if (row.outcome === "SUCCESS" || row.outcome === "HTTP_ERROR") {
      bucket.sum += row.responseTimeMs;
      bucket.count += 1;
    }
    if (row.outcome !== "SUCCESS") bucket.failures += 1;
  }
  return buckets.map((bucket, index) => ({
    t: new Date(start + index * width).toISOString(),
    avgMs: bucket.count ? round(bucket.sum / bucket.count) : null,
    failures: bucket.failures,
  }));
}

export async function getEndpointAnalytics(userId: string, endpointId: string, range: RangeKey) {
  const endpoint = await db.endpoint.findFirst({
    where: { id: endpointId, userId },
    select: { latencyThresholdMs: true },
  });
  if (!endpoint) return null;

  const now = Date.now();
  const span = RANGE_MS[range];
  const from = now - span;
  const select = { outcome: true, statusCode: true, responseTimeMs: true, checkedAt: true } as const;

  const [current, previous] = await Promise.all([
    db.healthCheck.findMany({
      where: { endpointId, checkedAt: { gte: new Date(from) } },
      select,
      orderBy: { checkedAt: "asc" },
      take: MAX_ROWS,
    }),
    db.healthCheck.findMany({
      where: { endpointId, checkedAt: { gte: new Date(from - span), lt: new Date(from) } },
      select,
      take: MAX_ROWS,
    }),
  ]);

  const statusDistribution: Record<string, number> = {};
  for (const row of current) {
    const key = row.statusCode === null ? "no response" : String(row.statusCode);
    statusDistribution[key] = (statusDistribution[key] ?? 0) + 1;
  }

  return {
    range,
    current: summarizeChecks(current, endpoint.latencyThresholdMs),
    previous: summarizeChecks(previous, endpoint.latencyThresholdMs),
    statusDistribution,
    series: buildSeries(current, from, now),
  };
}

// Dashboard overview across all of the user's endpoints, using database aggregates.
export async function getOverview(userId: string) {
  const since = new Date(Date.now() - RANGE_MS["24h"]);
  const scope = { endpoint: { userId }, checkedAt: { gte: since } };

  const [statusGroups, checks, successes, latency, recentFailures, recentAlerts, recentIncidents] = await Promise.all([
    db.endpoint.groupBy({ by: ["currentStatus"], where: { userId }, _count: { _all: true } }),
    db.healthCheck.count({ where: scope }),
    db.healthCheck.count({ where: { ...scope, outcome: "SUCCESS" } }),
    db.healthCheck.aggregate({
      where: { ...scope, outcome: { in: ["SUCCESS", "HTTP_ERROR"] } },
      _avg: { responseTimeMs: true },
    }),
    db.healthCheck.findMany({
      where: { ...scope, outcome: { not: "SUCCESS" } },
      orderBy: { checkedAt: "desc" },
      take: 10,
      select: {
        id: true,
        outcome: true,
        statusCode: true,
        errorMessage: true,
        checkedAt: true,
        endpoint: { select: { id: true, name: true } },
      },
    }),
    db.alert.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { endpoint: { select: { id: true, name: true } } },
    }),
    db.incident.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      take: 5,
      include: { endpoint: { select: { id: true, name: true } } },
    }),
  ]);

  const byStatus = { HEALTHY: 0, DEGRADED: 0, DOWN: 0, UNKNOWN: 0 };
  for (const group of statusGroups) {
    byStatus[group.currentStatus as keyof typeof byStatus] = group._count._all;
  }
  const totalEndpoints = Object.values(byStatus).reduce((sum, value) => sum + value, 0);
  const avgLatency = latency._avg.responseTimeMs;

  return {
    endpoints: { total: totalEndpoints, ...byStatus },
    last24h: {
      checks,
      uptimePercent: checks ? round((successes / checks) * 100) : null,
      errorRatePercent: checks ? round(((checks - successes) / checks) * 100) : null,
      avgResponseTimeMs: avgLatency == null ? null : round(avgLatency),
    },
    recentFailures,
    recentAlerts,
    recentIncidents,
  };
}
