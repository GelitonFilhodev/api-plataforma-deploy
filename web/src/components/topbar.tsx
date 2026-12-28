"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export function Topbar() {
  const { user, logout } = useAuth();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.replace("/login");
  }

  return (
    <header className="flex h-14 items-center justify-between border-b bg-white px-6 dark:border-zinc-800 dark:bg-zinc-900">
      <span className="text-sm font-semibold md:hidden">Terabits Deploy</span>
      <div className="ml-auto flex items-center gap-3">
        <span className="text-sm text-zinc-600 dark:text-zinc-400">{user?.email}</span>
        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium dark:bg-zinc-800">
          {user?.role}
        </span>
        <button
          onClick={handleLogout}
          className="rounded border px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Sair
        </button>
      </div>
    </header>
  );
}