import type { Queue } from "bullmq";
import { CHECK_JOB_NAME, SCHEDULER_PREFIX } from "@observatory/core";
import { db } from "./db";

// Makes BullMQ job schedulers match the database. Idempotent: safe to run at startup and on every tick.
// - Active endpoints get one scheduler keyed by endpoint id (upsert updates interval changes, no duplicates).
// - Schedulers for paused, disabled or deleted endpoints are removed.
export async function reconcileSchedules(queue: Queue): Promise<{ active: number; removed: number }> {
  const active = await db.endpoint.findMany({
    where: { isEnabled: true, isPaused: false },
    select: { id: true, intervalSeconds: true },
  });
  const activeKeys = new Set(active.map((endpoint) => SCHEDULER_PREFIX + endpoint.id));

  for (const endpoint of active) {
    await queue.upsertJobScheduler(
      SCHEDULER_PREFIX + endpoint.id,
      { every: endpoint.intervalSeconds * 1000 },
      {
        name: CHECK_JOB_NAME,
        data: { endpointId: endpoint.id },
        opts: { removeOnComplete: 200, removeOnFail: 500 },
      },
    );
  }

  let removed = 0;
  const existing = await queue.getJobSchedulers();
  for (const scheduler of existing) {
    if (scheduler.key.startsWith(SCHEDULER_PREFIX) && !activeKeys.has(scheduler.key)) {
      await queue.removeJobScheduler(scheduler.key);
      removed += 1;
    }
  }

  return { active: active.length, removed };
}
