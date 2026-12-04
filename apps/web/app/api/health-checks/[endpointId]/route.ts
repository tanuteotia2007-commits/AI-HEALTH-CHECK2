import { NextRequest, NextResponse } from "next/server";
import { endpointIdSchema, listQuerySchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { listEndpointChecks, PAGE_SIZE } from "@/lib/monitoring/queries";
import { jsonError } from "@/lib/http";

export async function GET(request: NextRequest, { params }: { params: Promise<{ endpointId: string }> }) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { endpointId } = await params;
  if (!endpointIdSchema.safeParse(endpointId).success) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  const query = listQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return jsonError(422, "VALIDATION_FAILED", "Invalid pagination.", query.error.flatten().fieldErrors);

  const result = await listEndpointChecks(auth.user.id, endpointId, query.data.page);
  if (!result) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  return NextResponse.json({ ...result, page: query.data.page, pageSize: PAGE_SIZE });
}
