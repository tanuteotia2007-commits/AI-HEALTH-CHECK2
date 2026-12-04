"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface Point {
  t: string;
  avgMs: number | null;
  failures: number;
}

export function LatencyChart({ data, thresholdMs }: { data: Point[]; thresholdMs: number }) {
  const hasData = data.some((point) => point.avgMs !== null);
  if (!hasData) {
    return <p className="py-16 text-center text-sm text-teal-700">No responses recorded in this range yet.</p>;
  }

  const points = data.map((point) => ({
    ...point,
    label: new Date(point.t).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }),
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#CFE3DD" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#2F6B6A" }} minTickGap={40} />
          <YAxis tick={{ fontSize: 11, fill: "#2F6B6A" }} unit=" ms" width={70} />
          <Tooltip />
          <ReferenceLine y={thresholdMs} stroke="#E9826A" strokeDasharray="5 5" label={{ value: "threshold", fill: "#E9826A", fontSize: 11 }} />
          <Line type="monotone" dataKey="avgMs" name="Avg response" stroke="#2F6B6A" strokeWidth={2} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
