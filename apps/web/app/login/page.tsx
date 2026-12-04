import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/utils";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (await getCurrentUser()) {
    redirect("/dashboard");
  }

  const { next } = await searchParams;

  return (
    <AuthShell
      title="Log in"
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="font-medium text-teal-900 underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <AuthForm mode="login" nextPath={safeNextPath(next)} />
    </AuthShell>
  );
}
