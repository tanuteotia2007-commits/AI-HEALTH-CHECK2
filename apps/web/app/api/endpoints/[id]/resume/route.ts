import { NextRequest, NextResponse } from "next/server";
import { endpointIdSchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { setEndpointPaused } from "@/lib/endpoints/repository";
import { toEndpointDto } from "@/lib/endpoints/mapper";
import { jsonError } from "@/lib/http";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  const endpoint = await setEndpointPaused(auth.user.id, id, false);
  if (!endpoint) return jsonError(404, "NOT_FOUND", "Endpoint not found.");

  return NextResponse.json({ endpoint: toEndpointDto(endpoint) });
}
