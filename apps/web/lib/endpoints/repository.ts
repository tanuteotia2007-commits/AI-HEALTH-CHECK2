import { db } from "@/lib/db";
import { encryptSecret } from "@observatory/core";
import type { EndpointInput, EndpointUpdate } from "@observatory/shared";

// Every query filters by userId, so one user can never read or change another user's endpoints.
// headersEncrypted is deliberately not selected: secret values never leave the server.
export const endpointSelect = {
  id: true,
  name: true,
  url: true,
  method: true,
  headerNames: true,
  body: true,
  expectedStatusCodes: true,
  intervalSeconds: true,
  timeoutMs: true,
  latencyThresholdMs: true,
  consecutiveFailureThreshold: true,
  retryCount: true,
  isEnabled: true,
  isPaused: true,
  createdAt: true,
  updatedAt: true,
} as const;

type Header = { name: string; value: string };

function headerFields(headers: Header[] | undefined) {
  if (headers === undefined) return {};
  if (headers.length === 0) return { headerNames: [], headersEncrypted: null };
  return {
    headerNames: headers.map((header) => header.name),
    headersEncrypted: encryptSecret(JSON.stringify(headers)),
  };
}

export async function listEndpoints(userId: string, page: number, pageSize: number) {
  const [items, total] = await db.$transaction([
    db.endpoint.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: endpointSelect,
    }),
    db.endpoint.count({ where: { userId } }),
  ]);
  return { items, total };
}

export function getEndpointForUser(userId: string, id: string) {
  return db.endpoint.findFirst({ where: { id, userId }, select: endpointSelect });
}

export function createEndpoint(userId: string, input: EndpointInput) {
  const { headers, ...rest } = input;
  return db.endpoint.create({
    data: { ...rest, userId, ...headerFields(headers) },
    select: endpointSelect,
  });
}

export async function updateEndpoint(userId: string, id: string, input: EndpointUpdate) {
  const { headers, ...rest } = input;
  const result = await db.endpoint.updateMany({
    where: { id, userId },
    data: { ...rest, ...headerFields(headers) },
  });
  if (result.count === 0) return null;
  return getEndpointForUser(userId, id);
}

export async function deleteEndpoint(userId: string, id: string): Promise<boolean> {
  const result = await db.endpoint.deleteMany({ where: { id, userId } });
  return result.count > 0;
}

export async function setEndpointPaused(userId: string, id: string, paused: boolean) {
  const result = await db.endpoint.updateMany({ where: { id, userId }, data: { isPaused: paused } });
  if (result.count === 0) return null;
  return getEndpointForUser(userId, id);
}
