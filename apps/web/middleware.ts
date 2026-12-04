import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@observatory/shared";

// Cheap gate only: checks that a session cookie exists. The token itself is validated
// in server components (getCurrentUser) because middleware cannot query the database.
export function middleware(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE_NAME)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
