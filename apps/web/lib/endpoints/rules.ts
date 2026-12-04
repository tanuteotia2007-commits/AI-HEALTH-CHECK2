export const BODY_NOT_ALLOWED_MESSAGE = "GET and HEAD requests cannot include a body.";

export function bodyNotAllowed(method: string, body: string | null | undefined): boolean {
  return (method === "GET" || method === "HEAD") && typeof body === "string" && body.length > 0;
}

export function endpointStatus(endpoint: { isEnabled: boolean; isPaused: boolean }) {
  if (!endpoint.isEnabled) return { label: "Disabled", tone: "bg-sand-200 text-teal-700" };
  if (endpoint.isPaused) return { label: "Paused", tone: "bg-butter text-teal-900" };
  return { label: "Active", tone: "bg-mint text-teal-900" };
}
