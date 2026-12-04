import { cn } from "@/lib/utils";

const tones = {
  mint: "bg-mint/70",
  peach: "bg-peach/80",
  lavender: "bg-lavender/80",
  butter: "bg-butter/80",
  sand: "bg-sand-50",
} as const;

export function Metric({
  label,
  value,
  hint,
  tone = "sand",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: keyof typeof tones;
}) {
  return (
    <div className={cn("rounded-card p-5 shadow-soft", tones[tone])}>
      <p className="text-sm text-teal-700">{label}</p>
      <p className="mt-2 font-display text-3xl text-teal-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-teal-700">{hint}</p>}
    </div>
  );
}
