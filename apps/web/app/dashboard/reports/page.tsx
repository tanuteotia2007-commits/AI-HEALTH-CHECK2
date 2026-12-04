import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/current-user";

const selectClass =
  "h-11 w-full rounded-2xl border border-teal-200 bg-white px-4 text-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-500";
const inputClass = selectClass;

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const today = new Date();
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  const iso = (date: Date) => date.toISOString().slice(0, 10);

  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <h1 className="font-display text-3xl text-teal-900">Reports</h1>
        <p className="mt-1 text-teal-700">Downloads are built from stored records only. Maximum range is 31 days.</p>
      </header>

      <Card>
        <form action="/api/reports" method="GET" className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm font-medium text-teal-900">Report type</span>
            <select name="type" className={selectClass} defaultValue="checks">
              <option value="checks">Health checks</option>
              <option value="incidents">Incidents</option>
              <option value="alerts">Alerts</option>
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-teal-900">Format</span>
            <select name="format" className={selectClass} defaultValue="csv">
              <option value="csv">CSV (spreadsheet)</option>
              <option value="pdf">PDF</option>
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-teal-900">From (UTC)</span>
            <input type="date" name="from" defaultValue={iso(weekAgo)} required className={inputClass} />
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-teal-900">To (UTC)</span>
            <input type="date" name="to" defaultValue={iso(today)} required className={inputClass} />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit">Download report</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
