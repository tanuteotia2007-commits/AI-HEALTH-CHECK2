import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@observatory/shared";
import { clearSessionCookie, deleteSessionByToken } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  await deleteSessionByToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
