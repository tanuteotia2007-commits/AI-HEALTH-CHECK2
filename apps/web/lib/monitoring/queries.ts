import { db } from "@/lib/db";

export const PAGE_SIZE = 20;

export function listAlerts(userId: string, openOnly: boolean, page: number) {
  return db.$transaction([
    db.alert.findMany({
      where: { userId, ...(openOnly ? { resolvedAt: null } : {}) },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { endpoint: { select: { id: true, name: true } } },
    }),
    db.alert.count({ where: { userId, ...(openOnly ? { resolvedAt: null } : {}) } }),
  ]).then(([items, total]) => ({ items, total }));
}

export function listIncidents(userId: string, page: number) {
  return db.$transaction([
    db.incident.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        endpoint: { select: { id: true, name: true } },
        events: { orderBy: { createdAt: "asc" } },
      },
    }),
    db.incident.count({ where: { userId } }),
  ]).then(([items, total]) => ({ items, total }));
}

export function listDependencies(userId: string) {
  return db.dependency.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      sourceId: true,
      targetId: true,
      source: { select: { name: true } },
      target: { select: { name: true } },
    },
  });
}

export async function listEndpointChecks(userId: string, endpointId: string, page: number) {
  const owned = await db.endpoint.findFirst({ where: { id: endpointId, userId }, select: { id: true } });
  if (!owned) return null;
  const [items, total] = await db.$transaction([
    db.healthCheck.findMany({
      where: { endpointId },
      orderBy: { checkedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        outcome: true,
        statusCode: true,
        responseTimeMs: true,
        attempts: true,
        errorMessage: true,
        checkedAt: true,
      },
    }),
    db.healthCheck.count({ where: { endpointId } }),
  ]);
  return { items, total };
}
