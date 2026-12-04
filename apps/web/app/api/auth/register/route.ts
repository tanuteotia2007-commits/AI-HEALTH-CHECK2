import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@observatory/shared";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { applySessionCookie, createSession } from "@/lib/auth/session";
import { jsonError, readJsonBody } from "@/lib/http";
import { logger } from "@/lib/logger";

// Prisma reports unique violations with code P2002. Checked structurally so this file does not depend on generated types.
function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = registerSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "VALIDATION_FAILED", "Please fix the highlighted fields.", parsed.error.flatten().fieldErrors);
  }

  const { name, email, password } = parsed.data;

  try {
    const user = await db.user.create({
      data: { name, email, passwordHash: await hashPassword(password) },
      select: { id: true, email: true, name: true },
    });

    const { token, expiresAt } = await createSession(user.id);
    const response = NextResponse.json({ user }, { status: 201 });
    applySessionCookie(response, token, expiresAt);

    logger.info("auth.registered", { userId: user.id });
    return response;
  } catch (error) {
    // Unique constraint on email: handles the race between the check and the insert.
    if (isUniqueConstraintError(error)) {
      return jsonError(409, "EMAIL_TAKEN", "An account with this email already exists.");
    }
    logger.error("auth.register_failed");
    return jsonError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
  }
}
