import Link from "next/link";
import { Landscape } from "@/components/landscape";
import { buttonVariants } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <Landscape />
      <div className="relative z-10 flex flex-col items-center text-center">
        <h1 className="font-display text-4xl text-teal-900 sm:text-5xl">API Behavior Observatory</h1>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link href="/register" className={buttonVariants({ variant: "primary" })}>
            Create account
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "secondary" })}>
            Log in
          </Link>
        </div>
      </div>
    </main>
  );
}
