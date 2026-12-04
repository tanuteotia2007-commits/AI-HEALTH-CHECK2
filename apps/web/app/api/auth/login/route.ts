import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@observatory/shared";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { applySessionCookie, createSession } from "@/lib/auth/session";
import { jsonError, readJsonBody } from "@/lib/http";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(422, "VALIDATION_FAILED", "Please fix the highlighted fields.", parsed.error.flatten().fieldErrors);
  }

  const { email, password } = parsed.data;
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, passwordHash: true },
  });

  // Same message for unknown email and wrong password, to avoid account enumeration.
  const valid = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !valid) {
    logger.warn("auth.login_failed");
    return jsonError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const { token, expiresAt } = await createSession(user.id);
  const response = NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name },
  });
  applySessionCookie(response, token, expiresAt);

  logger.info("auth.login_succeeded", { userId: user.id });
  return response;
}
