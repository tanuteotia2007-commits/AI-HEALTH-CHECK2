import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@observatory/shared";
import { getUserBySessionToken } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";

export type ApiUser = { id: string; email: string; name: string };

// Use at the top of every protected Route Handler.
export async function requireApiUser(request: NextRequest): Promise<{ user: ApiUser } | { response: NextResponse }> {
  const user = await getUserBySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!user) {
    return { response: jsonError(401, "UNAUTHENTICATED", "Login is required.") };
  }
  return { user };
}
