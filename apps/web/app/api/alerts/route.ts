import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { listAlerts } from "@/lib/monitoring/queries";

export async function GET(request: NextRequest) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const openOnly = request.nextUrl.searchParams.get("status") !== "all";
  const page = Math.max(1, Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10) || 1);
  const { items, total } = await listAlerts(auth.user.id, openOnly, page);
  return NextResponse.json({ items, total, page });
}
