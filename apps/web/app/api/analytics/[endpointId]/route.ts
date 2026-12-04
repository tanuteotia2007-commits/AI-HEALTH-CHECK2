import { NextRequest, NextResponse } from "next/server";
import { endpointIdSchema, rangeSchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { getEndpointAnalytics } from "@/lib/analytics/service";
import { jsonError } from "@/lib/http";

export async function GET(request: NextRequest, { params }: { params: Promise<{ endpointId: string }> }) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { endpointId } = await params;
  if (!endpointIdSchema.safeParse(endpointId).success) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  const range = rangeSchema.parse(request.nextUrl.searchParams.get("range") ?? "24h");
  const analytics = await getEndpointAnalytics(auth.user.id, endpointId, range);
  if (!analytics) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  return NextResponse.json(analytics);
}
