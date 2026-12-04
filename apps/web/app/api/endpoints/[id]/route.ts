import { NextRequest, NextResponse } from "next/server";
import { endpointIdSchema, endpointUpdateSchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { deleteEndpoint, getEndpointForUser, updateEndpoint } from "@/lib/endpoints/repository";
import { toEndpointDto } from "@/lib/endpoints/mapper";
import { BODY_NOT_ALLOWED_MESSAGE, bodyNotAllowed } from "@/lib/endpoints/rules";
import { jsonError, readJsonBody } from "@/lib/http";
import { logger } from "@/lib/logger";

type RouteContext = { params: Promise<{ id: string }> };

const notFound = () => jsonError(404, "NOT_FOUND", "Endpoint not found.");

export async function GET(request: NextRequest, { params }: RouteContext) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) return notFound();

  const endpoint = await getEndpointForUser(auth.user.id, id);
  if (!endpoint) return notFound();

  return NextResponse.json({ endpoint: toEndpointDto(endpoint) });
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) return notFound();

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = endpointUpdateSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "VALIDATION_FAILED", "Please fix the highlighted fields.", parsed.error.flatten().fieldErrors);
  }

  // Validate the combination of method and body after merging with the stored values.
  const existing = await getEndpointForUser(auth.user.id, id);
  if (!existing) return notFound();

  const method = parsed.data.method ?? existing.method;
  const nextBody = parsed.data.body !== undefined ? parsed.data.body : existing.body;
  if (bodyNotAllowed(method, nextBody)) {
    return jsonError(422, "VALIDATION_FAILED", BODY_NOT_ALLOWED_MESSAGE, { body: [BODY_NOT_ALLOWED_MESSAGE] });
  }

  const updated = await updateEndpoint(auth.user.id, id, parsed.data);
  if (!updated) return notFound();

  logger.info("endpoint.updated", { userId: auth.user.id, endpointId: id });
  return NextResponse.json({ endpoint: toEndpointDto(updated) });
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) return notFound();

  const deleted = await deleteEndpoint(auth.user.id, id);
  if (!deleted) return notFound();

  logger.info("endpoint.deleted", { userId: auth.user.id, endpointId: id });
  return NextResponse.json({ ok: true });
}
