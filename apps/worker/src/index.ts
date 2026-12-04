import { Queue, Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { CHECK_JOB_NAME, MONITORING_QUEUE_NAME } from "@observatory/core";
import { db } from "./db";
import { log } from "./logger";
import { processCheck } from "./processor";
import { pruneHealthChecks } from "./prune";
import { reconcileSchedules } from "./scheduler";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

const REDIS_URL = requireEnv("REDIS_URL");
const CONCURRENCY = Math.max(1, Number(process.env.WORKER_CONCURRENCY ?? 5) || 5);
const RECONCILE_MS = Math.max(5, Number(process.env.RECONCILE_INTERVAL_SECONDS ?? 30) || 30) * 1000;
const RETENTION_DAYS = Math.max(1, Number(process.env.RETENTION_DAYS ?? 30) || 30);
const PRUNE_MS = 60 * 60 * 1000;

// BullMQ needs separate connections for the queue and for the blocking worker loop.
const queueConnection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
const workerConnection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
const queue = new Queue(MONITORING_QUEUE_NAME, { connection: queueConnection });

const worker = new Worker(
  MONITORING_QUEUE_NAME,
  async (job: Job<{ endpointId: string }>) => {
    if (job.name !== CHECK_JOB_NAME) return;
    await processCheck(job.data.endpointId);
  },
  { connection: workerConnection, concurrency: CONCURRENCY },
);

worker.on("failed", (job, error) => {
  log("error", "job.failed", { jobId: job?.id, endpointId: job?.data?.endpointId, error: error.message });
});
worker.on("error", (error) => {
  log("error", "worker.error", { error: error.message });
});

async function runReconcile() {
  try {
    const result = await reconcileSchedules(queue);
    log("info", "schedules.reconciled", result);
  } catch (error) {
    log("error", "schedules.reconcile_failed", { error: error instanceof Error ? error.message : String(error) });
  }
}

async function runPrune() {
  try {
    const deleted = await pruneHealthChecks(RETENTION_DAYS);
    if (deleted > 0) log("info", "checks.pruned", { deleted, retentionDays: RETENTION_DAYS });
  } catch (error) {
    log("error", "checks.prune_failed", { error: error instanceof Error ? error.message : String(error) });
  }
}

async function start() {
  await db.$queryRaw`SELECT 1`;
  log("info", "worker.started", { concurrency: CONCURRENCY, retentionDays: RETENTION_DAYS });
  await runReconcile();
  setTimeout(runPrune, 60_000);
}

const reconcileTimer = setInterval(runReconcile, RECONCILE_MS);
const pruneTimer = setInterval(runPrune, PRUNE_MS);

let shuttingDown = false;
async function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  log("info", "worker.shutdown", { signal });
  clearInterval(reconcileTimer);
  clearInterval(pruneTimer);
  // close() waits for in-flight checks to finish before resolving.
  await worker.close();
  await queue.close();
  queueConnection.disconnect();
  workerConnection.disconnect();
  await db.$disconnect();
  process.exit(0);
}

process.on("SIGTERM", (signal) => void shutdown(signal));
process.on("SIGINT", (signal) => void shutdown(signal));

start().catch((error) => {
  log("error", "worker.start_failed", { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
});
