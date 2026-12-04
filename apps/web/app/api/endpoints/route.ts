import { NextRequest, NextResponse } from "next/server";
import { endpointInputSchema, listQuerySchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { createEndpoint, listEndpoints } from "@/lib/endpoints/repository";
import { toEndpointDto } from "@/lib/endpoints/mapper";
import { BODY_NOT_ALLOWED_MESSAGE, bodyNotAllowed } from "@/lib/endpoints/rules";
import { jsonError, readJsonBody } from "@/lib/http";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const query = listQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) {
    return jsonError(422, "VALIDATION_FAILED", "Invalid pagination parameters.", query.error.flatten().fieldErrors);
  }

  const { page, pageSize } = query.data;
  const { items, total } = await listEndpoints(auth.user.id, page, pageSize);

  return NextResponse.json({
    items: items.map(toEndpointDto),
    page,
    pageSize,
    total,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = endpointInputSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "VALIDATION_FAILED", "Please fix the highlighted fields.", parsed.error.flatten().fieldErrors);
  }

  if (bodyNotAllowed(parsed.data.method, parsed.data.body)) {
    return jsonError(422, "VALIDATION_FAILED", BODY_NOT_ALLOWED_MESSAGE, { body: [BODY_NOT_ALLOWED_MESSAGE] });
  }

  const endpoint = await createEndpoint(auth.user.id, parsed.data);
  logger.info("endpoint.created", { userId: auth.user.id, endpointId: endpoint.id });

  return NextResponse.json({ endpoint: toEndpointDto(endpoint) }, { status: 201 });
}
