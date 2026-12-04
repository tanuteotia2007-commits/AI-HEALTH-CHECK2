import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-teal-900 text-sand-50 hover:bg-teal-700",
  secondary: "bg-butter text-teal-900 hover:bg-[#f2d375]",
  ghost: "bg-transparent text-teal-900 hover:bg-sand-200",
};

export function buttonVariants({ variant = "primary", className }: { variant?: Variant; className?: string } = {}) {
  return cn(
    "inline-flex h-11 items-center justify-center rounded-pill px-6 text-sm font-medium transition",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    className,
  );
}

export function Button({
  variant,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={buttonVariants({ variant, className })} {...props} />;
}
