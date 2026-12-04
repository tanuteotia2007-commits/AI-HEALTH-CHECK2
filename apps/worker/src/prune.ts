import { db } from "./db";

// Deletes health checks older than the retention window in bounded batches to avoid long locks.
export async function pruneHealthChecks(retentionDays: number): Promise<number> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  let deleted = 0;
  for (;;) {
    const batch = await db.healthCheck.findMany({
      where: { checkedAt: { lt: cutoff } },
      select: { id: true },
      take: 5000,
    });
    if (batch.length === 0) break;
    const result = await db.healthCheck.deleteMany({ where: { id: { in: batch.map((row: { id: string }) => row.id) } } });
    deleted += result.count;
  }
  return deleted;
}
