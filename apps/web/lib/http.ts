import { NextResponse } from "next/server";
import type { ApiErrorBody } from "@observatory/shared";

export function jsonError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string[] | undefined>,
) {
  const body: ApiErrorBody = {
    error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) },
  };
  return NextResponse.json(body, { status });
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return {
      ok: false,
      response: jsonError(400, "INVALID_JSON", "Request body must be valid JSON."),
    };
  }
}
