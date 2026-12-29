"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { getApp } from "@/services/apps";
import { ApiError } from "@/lib/http";
import { AppContext } from "@/lib/app-context";
import { StatusBadge } from "@/components/status-badge";
import type { AppView } from "@/types";

const TABS = [
  { href: "", label: "Visão geral" },
  { href: "/envs", label: "Variáveis" },
  { href: "/deployments", label: "Deployments" },
  { href: "/live-logs", label: "Logs" },
  { href: "/metrics", label: "Métricas" },
  { href: "/settings", label: "Configurações" },
];

function AppShell({ id, children }: { id: number; children: ReactNode }) {
  const pathname = usePathname();
  const invalid = !Number.isInteger(id) || id < 1;

  const [app, setApp] = useState<AppView | null>(null);
  const [loading, setLoading] = useState(!invalid);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (invalid) return;
    let cancelled = false;

    getApp(id)
      .then((data) => {
        if (!cancelled) setApp(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setError(
            err instanceof ApiError
              ? err.message
              : "Não foi possível carregar a aplicação.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, invalid, reloadKey]);

  function handleReload() {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }

  if (invalid || notFound) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <p className="text-lg font-medium">Aplicação não encontrada.</p>
        <Link href="/apps" className="mt-3 inline-block text-sm underline">
          Voltar para Aplicações
        </Link>
      </div>
    );
  }

  if (loading) {
    return <p className="text-sm text-zinc-500">Carregando aplicação...</p>;
  }

  if (error || !app) {
    return (
      <div
        role="alert"
        className="mx-auto w-full max-w-5xl rounded border border-red-300 p-4 text-sm dark:border-red-900"
      >
        <p className="text-red-600">{error}</p>
        <button
          onClick={handleReload}
          className="mt-3 rounded border px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Tentar de novo
        </button>
      </div>
    );
  }

  const base = `/apps/${app.id}`;

  return (
    <AppContext.Provider value={app}>
      <div className="mx-auto w-full max-w-5xl">
        <Link href="/apps" className="text-sm text-zinc-500 hover:underline">
          ← Aplicações
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{app.name}</h1>
          <StatusBadge status={app.status} />
        </div>

        <nav className="mt-4 flex gap-1 border-b dark:border-zinc-800">
          {TABS.map((tab) => {
            const href = `${base}${tab.href}`;
            const active =
              tab.href === "" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={tab.label}
                href={href}
                className={`-mb-px border-b-2 px-4 py-2 text-sm ${
                  active
                    ? "border-black font-medium dark:border-white"
                    : "border-transparent text-zinc-500 hover:text-black dark:hover:text-white"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6">{children}</div>
      </div>
    </AppContext.Provider>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();

  return (
    <AppShell key={id} id={Number(id)}>
      {children}
    </AppShell>
  );
}