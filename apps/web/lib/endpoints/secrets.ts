import { decryptSecret } from "@observatory/core";
import { db } from "@/lib/db";

export interface RunnableEndpoint {
  url: string;
  method: string;
  body: string | null;
  expectedStatusCodes: number[];
  timeoutMs: number;
  headers: Record<string, string>;
}

// Decrypts stored headers for server-side execution only. Never send the result to the client.
export async function getRunnableEndpoint(userId: string, id: string): Promise<RunnableEndpoint | null> {
  const row = await db.endpoint.findFirst({
    where: { id, userId },
    select: {
      url: true,
      method: true,
      body: true,
      expectedStatusCodes: true,
      timeoutMs: true,
      headersEncrypted: true,
    },
  });
  if (!row) return null;
  const stored: { name: string; value: string }[] = row.headersEncrypted
    ? JSON.parse(decryptSecret(row.headersEncrypted))
    : [];
  return {
    url: row.url,
    method: row.method,
    body: row.body,
    expectedStatusCodes: row.expectedStatusCodes,
    timeoutMs: row.timeoutMs,
    headers: Object.fromEntries(stored.map((header) => [header.name, header.value])),
  };
}
