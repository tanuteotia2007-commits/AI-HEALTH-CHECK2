import { NextRequest, NextResponse } from "next/server";
import { runHttpCheck } from "@observatory/core";
import { endpointIdSchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { getRunnableEndpoint } from "@/lib/endpoints/secrets";
import { jsonError } from "@/lib/http";

// Manual test: runs one check now and returns the result. Nothing is written to health check history,
// so manual tests never affect uptime, failure counters, incidents or alerts.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  const endpoint = await getRunnableEndpoint(auth.user.id, id);
  if (!endpoint) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  const result = await runHttpCheck({
    url: endpoint.url,
    method: endpoint.method,
    headers: endpoint.headers,
    body: endpoint.body,
    timeoutMs: endpoint.timeoutMs,
    expectedStatusCodes: endpoint.expectedStatusCodes,
  });

  return NextResponse.json({ result });
}
