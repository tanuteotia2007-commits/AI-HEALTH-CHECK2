"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={pending}
      className="w-full rounded-pill bg-sand-50/10 px-4 py-2 text-sm text-teal-50 transition hover:bg-sand-50/20 disabled:opacity-50"
    >
      {pending ? "Logging out..." : "Log out"}
    </button>
  );
}
