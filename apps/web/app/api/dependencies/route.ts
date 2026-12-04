import { NextRequest, NextResponse } from "next/server";
import { dependencyInputSchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { db } from "@/lib/db";
import { jsonError, readJsonBody } from "@/lib/http";
import { listDependencies } from "@/lib/monitoring/queries";

export async function GET(request: NextRequest) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;
  return NextResponse.json({ items: await listDependencies(auth.user.id) });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = dependencyInputSchema.safeParse(body.data);
  if (!parsed.success) return jsonError(422, "VALIDATION_FAILED", parsed.error.issues[0].message);

  // Both endpoints must belong to the caller. Otherwise the relationship could link to foreign data.
  const owned = await db.endpoint.count({
    where: { id: { in: [parsed.data.sourceId, parsed.data.targetId] }, userId: auth.user.id },
  });
  if (owned !== 2) return jsonError(404, "NOT_FOUND", "One of the endpoints was not found.");

  const existing = await db.dependency.findUnique({
    where: { sourceId_targetId: { sourceId: parsed.data.sourceId, targetId: parsed.data.targetId } },
    select: { id: true },
  });
  if (existing) return jsonError(409, "ALREADY_EXISTS", "This dependency already exists.");

  const dependency = await db.dependency.create({
    data: { userId: auth.user.id, sourceId: parsed.data.sourceId, targetId: parsed.data.targetId },
    select: { id: true, sourceId: true, targetId: true },
  });
  return NextResponse.json({ dependency }, { status: 201 });
}
