import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-2xl border border-teal-200 bg-white px-4 text-teal-900",
        "placeholder:text-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500",
        className,
      )}
      {...props}
    />
  );
}
