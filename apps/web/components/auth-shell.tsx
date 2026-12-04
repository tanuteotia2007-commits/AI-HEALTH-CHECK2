import type { ReactNode } from "react";
import { Landscape } from "@/components/landscape";

export function AuthShell({ title, children, footer }: { title: string; children: ReactNode; footer: ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <Landscape />
      <div className="relative z-10 w-full max-w-md rounded-card bg-sand-50/95 p-8 shadow-soft backdrop-blur sm:p-10">
        <h1 className="font-display text-3xl text-teal-900">{title}</h1>
        <div className="mt-8">{children}</div>
        <div className="mt-8 text-center text-sm text-teal-700">{footer}</div>
      </div>
    </main>
  );
}
