"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export default function AppsPage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.replace("/login");
  }

  return (
    <main className="mx-auto w-full max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Aplicações</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Logado como <strong>{user?.email}</strong> ({user?.role})
      </p>
      <p className="mt-6 text-sm text-zinc-500">
        (Página provisória. O dashboard de apps vem na próxima parte.)
      </p>
      <button
        onClick={handleLogout}
        className="mt-6 rounded border px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-900"
      >
        Sair
      </button>
    </main>
  );
}