import { z } from "zod";

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;
export type HttpMethodName = (typeof HTTP_METHODS)[number];

export const MAX_BODY_LENGTH = 8192;
export const MAX_HEADERS = 20;

// Headers the monitoring worker controls itself. Letting users set them would break requests
// or allow request smuggling through hop-by-hop headers.
const FORBIDDEN_HEADERS = new Set([
  "host",
  "content-length",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "te",
  "trailer",
  "proxy-connection",
  "proxy-authorization",
]);

export const endpointIdSchema = z.string().uuid();

const headerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Header name is required.")
    .max(100)
    .regex(/^[A-Za-z0-9-]+$/, "Header names can only contain letters, digits and hyphens."),
  value: z
    .string()
    .max(2000)
    .refine((value) => !/[\r\n]/.test(value), "Header values cannot contain line breaks."),
});

export const headersSchema = z
  .array(headerSchema)
  .max(MAX_HEADERS, `You can add at most ${MAX_HEADERS} headers.`)
  .superRefine((headers, ctx) => {
    const seen = new Set<string>();
    headers.forEach((header, index) => {
      const lower = header.name.toLowerCase();
      if (FORBIDDEN_HEADERS.has(lower)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "name"],
          message: `${header.name} is managed automatically and cannot be set.`,
        });
      }
      if (seen.has(lower)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "name"],
          message: `Duplicate header: ${header.name}.`,
        });
      }
      seen.add(lower);
    });
  });

const urlSchema = z
  .string()
  .trim()
  .max(2048, "URL is too long.")
  .refine((value) => {
    try {
      const { protocol } = new URL(value);
      return protocol === "http:" || protocol === "https:";
    } catch {
      return false;
    }
  }, "URL must be a valid http:// or https:// address.");

export const endpointInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(100),
  url: urlSchema,
  method: z.enum(HTTP_METHODS).default("GET"),
  headers: headersSchema.optional(),
  body: z.string().max(MAX_BODY_LENGTH, "Body must be at most 8192 characters.").nullable().optional(),
  expectedStatusCodes: z
    .array(z.number().int().min(100).max(599))
    .min(1, "Add at least one expected status code.")
    .max(20)
    .default([200]),
  intervalSeconds: z.number().int().min(30, "Interval must be at least 30 seconds.").max(86400).default(60),
  timeoutMs: z.number().int().min(100).max(30000).default(5000),
  latencyThresholdMs: z.number().int().min(1).max(60000).default(1000),
  consecutiveFailureThreshold: z.number().int().min(1).max(20).default(3),
  retryCount: z.number().int().min(0).max(5).default(0),
  isEnabled: z.boolean().default(true),
});

export const endpointUpdateSchema = endpointInputSchema.partial();

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type EndpointInput = z.infer<typeof endpointInputSchema>;
export type EndpointUpdate = z.infer<typeof endpointUpdateSchema>;

// Safe public shape. Header values are never included; only their names.
export interface EndpointDto {
  id: string;
  name: string;
  url: string;
  method: HttpMethodName;
  headerNames: string[];
  body: string | null;
  expectedStatusCodes: number[];
  intervalSeconds: number;
  timeoutMs: number;
  latencyThresholdMs: number;
  consecutiveFailureThreshold: number;
  retryCount: number;
  isEnabled: boolean;
  isPaused: boolean;
  createdAt: string;
  updatedAt: string;
}
