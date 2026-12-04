import type { ReactNode } from "react";

export function Field({
  label,
  errors,
  hint,
  children,
}: {
  label: string;
  errors?: string[];
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-teal-900">{label}</span>
      {children}
      {hint && <span className="block text-xs text-teal-600">{hint}</span>}
      {errors?.map((message) => (
        <span key={message} className="block text-xs text-coral">
          {message}
        </span>
      ))}
    </label>
  );
}
