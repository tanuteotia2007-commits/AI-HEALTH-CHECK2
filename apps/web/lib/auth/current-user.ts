import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "@observatory/shared";
import { getUserBySessionToken } from "@/lib/auth/session";

// Use in server components and layouts. Returns null when the session is missing or expired.
export async function getCurrentUser() {
  const store = await cookies();
  return getUserBySessionToken(store.get(SESSION_COOKIE_NAME)?.value);
}
