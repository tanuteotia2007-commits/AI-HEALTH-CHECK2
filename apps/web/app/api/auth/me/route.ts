import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@observatory/shared";
import { getUserBySessionToken } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";

export async function GET(request: NextRequest) {
  const user = await getUserBySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!user) {
    return jsonError(401, "UNAUTHENTICATED", "Login is required.");
  }
  return NextResponse.json({ user });
}
