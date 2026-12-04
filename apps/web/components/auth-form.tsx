"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Mode = "login" | "register";
type FieldErrors = Partial<Record<string, string[] | undefined>>;

export function AuthForm({ mode, nextPath }: { mode: Mode; nextPath?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const isRegister = mode === "register";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setPending(true);

    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());

    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(data?.error?.message ?? "Something went wrong. Please try again.");
        setFieldErrors(data?.error?.fieldErrors ?? {});
        setPending(false);
        return;
      }

      router.replace(nextPath ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {isRegister && (
        <Field label="Name" errors={fieldErrors.name}>
          <Input name="name" autoComplete="name" required />
        </Field>
      )}

      <Field label="Email" errors={fieldErrors.email}>
        <Input name="email" type="email" autoComplete="email" required />
      </Field>

      <Field label="Password" errors={fieldErrors.password} hint={isRegister ? "At least 8 characters." : undefined}>
        <Input
          name="password"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
        />
      </Field>

      {error && (
        <p role="alert" className="rounded-2xl bg-coral/15 px-4 py-3 text-sm text-teal-900">
          {error}
        </p>
      )}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Please wait..." : isRegister ? "Create account" : "Log in"}
      </Button>
    </form>
  );
}
