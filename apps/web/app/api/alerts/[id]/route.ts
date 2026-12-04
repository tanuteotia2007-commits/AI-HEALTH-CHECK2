import { NextRequest, NextResponse } from "next/server";
import { alertUpdateSchema, endpointIdSchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { db } from "@/lib/db";
import { jsonError, readJsonBody } from "@/lib/http";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) return jsonError(404, "NOT_FOUND", "Alert not found.");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = alertUpdateSchema.safeParse(body.data);
  if (!parsed.success) return jsonError(422, "VALIDATION_FAILED", parsed.error.issues[0].message);

  const now = new Date();
  const result = await db.alert.updateMany({
    where: { id, userId: auth.user.id },
    data: {
      acknowledgedAt: parsed.data.acknowledged === undefined ? undefined : parsed.data.acknowledged ? now : null,
      resolvedAt: parsed.data.resolved === undefined ? undefined : parsed.data.resolved ? now : null,
    },
  });
  if (result.count === 0) return jsonError(404, "NOT_FOUND", "Alert not found.");

  return NextResponse.json({ ok: true });
}
