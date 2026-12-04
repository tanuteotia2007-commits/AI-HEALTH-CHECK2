export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

// Only allow same-site relative paths in ?next= to prevent open redirects.
export function safeNextPath(value: string | undefined): string | undefined {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : undefined;
}
