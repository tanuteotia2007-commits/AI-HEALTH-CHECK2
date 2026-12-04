import { z } from "zod";

export const RANGE_MS = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
} as const;

export const rangeSchema = z.enum(["24h", "7d", "30d"]).catch("24h");

export const alertUpdateSchema = z
  .object({
    acknowledged: z.boolean().optional(),
    resolved: z.boolean().optional(),
  })
  .refine((value) => value.acknowledged !== undefined || value.resolved !== undefined, "Nothing to update.");

export const dependencyInputSchema = z
  .object({
    sourceId: z.string().uuid(),
    targetId: z.string().uuid(),
  })
  .refine((value) => value.sourceId !== value.targetId, "An endpoint cannot depend on itself.");

const DAY_MS = 24 * 60 * 60 * 1000;

export const reportQuerySchema = z
  .object({
    type: z.enum(["checks", "incidents", "alerts"]),
    format: z.enum(["csv", "pdf"]).default("csv"),
    from: z.coerce.date(),
    to: z.coerce.date(),
  })
  .refine((value) => value.from < value.to, "'from' must be before 'to'.")
  .refine((value) => value.to.getTime() - value.from.getTime() <= 31 * DAY_MS, "Maximum report range is 31 days.");

export type RangeKey = keyof typeof RANGE_MS;
