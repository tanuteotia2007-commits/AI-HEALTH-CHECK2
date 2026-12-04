type Level = "info" | "warn" | "error";

// Structured JSON logs. Never log decrypted headers, bodies, or raw tokens.
export function log(level: Level, message: string, meta: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, message, ...meta });
  if (level === "error") console.error(line);
  else console.log(line);
}
