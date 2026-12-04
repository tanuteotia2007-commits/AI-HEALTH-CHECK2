import { NextRequest } from "next/server";
import { reportQuerySchema } from "@observatory/shared";
import { requireApiUser } from "@/lib/auth/require-api-user";
import { buildReport, toCsv, toPdf } from "@/lib/reports/generate";
import { jsonError } from "@/lib/http";

// GET so reports can be downloaded from a plain form submission. Range and type are validated by Zod.
export async function GET(request: NextRequest) {
  const auth = await requireApiUser(request);
  if ("response" in auth) return auth.response;

  const params = request.nextUrl.searchParams;
  const parsed = reportQuerySchema.safeParse({
    type: params.get("type") ?? undefined,
    format: params.get("format") ?? undefined,
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
  });
  if (!parsed.success) {
    return jsonError(422, "VALIDATION_FAILED", parsed.error.issues[0].message);
  }

  const { type, format, from, to } = parsed.data;
  const table = await buildReport(auth.user.id, type, from, to);
  const period = `${from.toISOString().slice(0, 10)} to ${to.toISOString().slice(0, 10)}`;
  const filename = `${type}-${from.toISOString().slice(0, 10)}_${to.toISOString().slice(0, 10)}`;

  if (format === "csv") {
    return new Response(toCsv(table), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}.csv"`,
      },
    });
  }

  const pdf = await toPdf(table, period);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}.pdf"`,
    },
  });
}
