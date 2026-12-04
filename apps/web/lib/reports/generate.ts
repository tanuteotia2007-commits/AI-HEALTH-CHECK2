import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/lib/db";

export type ReportType = "checks" | "incidents" | "alerts";

export interface ReportTable {
  title: string;
  headers: string[];
  rows: (string | number | null)[][];
}

const ROW_LIMIT = 10_000;

const iso = (value: Date | null) => (value ? value.toISOString() : "");

// Every row comes from stored records within the requested range and the user's own endpoints.
export async function buildReport(userId: string, type: ReportType, from: Date, to: Date): Promise<ReportTable> {
  if (type === "checks") {
    const checks = await db.healthCheck.findMany({
      where: { endpoint: { userId }, checkedAt: { gte: from, lte: to } },
      orderBy: { checkedAt: "asc" },
      take: ROW_LIMIT,
      include: { endpoint: { select: { name: true } } },
    });
    return {
      title: "Health checks",
      headers: ["Checked at (UTC)", "Endpoint", "Outcome", "HTTP status", "Response ms", "Attempts", "Error"],
      rows: checks.map((check) => [
        iso(check.checkedAt),
        check.endpoint.name,
        check.outcome,
        check.statusCode,
        check.responseTimeMs,
        check.attempts,
        check.errorMessage,
      ]),
    };
  }

  if (type === "incidents") {
    const incidents = await db.incident.findMany({
      where: { userId, startedAt: { gte: from, lte: to } },
      orderBy: { startedAt: "asc" },
      take: ROW_LIMIT,
      include: { endpoint: { select: { name: true } } },
    });
    return {
      title: "Incidents",
      headers: ["Started (UTC)", "Resolved (UTC)", "Endpoint", "Current state"],
      rows: incidents.map((incident) => [
        iso(incident.startedAt),
        iso(incident.resolvedAt),
        incident.endpoint.name,
        incident.state,
      ]),
    };
  }

  const alerts = await db.alert.findMany({
    where: { userId, createdAt: { gte: from, lte: to } },
    orderBy: { createdAt: "asc" },
    take: ROW_LIMIT,
    include: { endpoint: { select: { name: true } } },
  });
  return {
    title: "Alerts",
    headers: ["Created (UTC)", "Endpoint", "Type", "Severity", "Acknowledged", "Resolved (UTC)", "Message"],
    rows: alerts.map((alert) => [
      iso(alert.createdAt),
      alert.endpoint.name,
      alert.type,
      alert.severity,
      alert.acknowledgedAt ? "yes" : "no",
      iso(alert.resolvedAt),
      alert.message,
    ]),
  };
}

// Prevents spreadsheet formula injection: cells starting with = + - @ are prefixed with a quote.
function csvCell(value: string | number | null): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(table: ReportTable): string {
  const lines = [table.headers.map(csvCell).join(",")];
  for (const row of table.rows) lines.push(row.map(csvCell).join(","));
  return lines.join("\r\n") + "\r\n";
}

// Standard PDF fonts only support WinAnsi characters, so anything else is replaced.
const pdfSafe = (text: string) => text.replace(/[^\x20-\x7E]/g, "?");

export async function toPdf(table: ReportTable, periodLabel: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.23, 0.24);
  const muted = rgb(0.3, 0.4, 0.4);

  let page = doc.addPage();
  const top = page.getHeight() - 50;
  let y = top;

  const write = (text: string, size: number, font = regular, color = ink) => {
    if (y < 60) {
      page = doc.addPage();
      y = top;
    }
    page.drawText(pdfSafe(text), { x: 40, y, size, font, color });
    y -= size + 6;
  };

  write("API Behavior Observatory", 10, regular, muted);
  write(`${table.title} report`, 18, bold);
  write(`Period: ${periodLabel} (UTC)`, 10, regular, muted);
  write(`Rows: ${table.rows.length}`, 10, regular, muted);
  y -= 10;
  write(table.headers.join(" | ").slice(0, 110), 8, bold);
  for (const row of table.rows.slice(0, 2000)) {
    write(row.map((cell) => (cell === null ? "-" : String(cell))).join(" | ").slice(0, 110), 7, regular);
  }
  if (table.rows.length > 2000) write("Output truncated at 2000 rows. Export CSV for the full data.", 8, regular, muted);

  return doc.save();
}
