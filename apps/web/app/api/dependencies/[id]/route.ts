import { NextRequest, NextResponse } from "next/server";
import { endpointIdSchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/http";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) return jsonError(404, "NOT_FOUND", "Dependency not found.");

  const result = await db.dependency.deleteMany({ where: { id, userId: auth.user.id } });
  if (result.count === 0) return jsonError(404, "NOT_FOUND", "Dependency not found.");
  return NextResponse.json({ ok: true });
}
