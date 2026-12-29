"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { listApps } from "@/services/apps";
import { ApiError } from "@/lib/http";
import { StatusBadge } from "@/components/status-badge";
import type { AppView } from "@/types";

export default function AppsPage() {
  const [apps, setApps] = useState<AppView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    listApps()
      .then((data) => {
        if (!cancelled) setApps(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Não foi possível carregar as aplicações.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function handleReload() {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Aplicações</h1>
        <Link
          href="/apps/new"
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-black"
        >
          Nova aplicação
        </Link>
      </div>

      {loading && (
        <p className="mt-8 text-sm text-zinc-500">Carregando aplicações...</p>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="mt-8 rounded border border-red-300 p-4 text-sm dark:border-red-900"
        >
          <p className="text-red-600">{error}</p>
          <button
            onClick={handleReload}
            className="mt-3 rounded border px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Tentar de novo
          </button>
        </div>
      )}

      {!loading && !error && apps.length === 0 && (
        <div className="mt-8 rounded border border-dashed p-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
          Nenhuma aplicação cadastrada ainda.
        </div>
      )}

      {!loading && !error && apps.length > 0 && (
        <>
          <div className="mt-6 overflow-x-auto rounded border dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-3 font-medium">Nome</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Branch</th>
                  <th className="px-4 py-3 font-medium">Porta</th>
                  <th className="px-4 py-3 font-medium">Acesso</th>
                  <th className="px-4 py-3 font-medium">Criada em</th>
                </tr>
              </thead>
              <tbody>
                {apps.map((app) => (
                  <tr key={app.id} className="border-b last:border-b-0 dark:border-zinc-800">
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/apps/${app.id}`} className="hover:underline">
                        {app.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{app.branch}</td>
                    <td className="px-4 py-3">{app.port}</td>
                    <td className="px-4 py-3">
                      {app.url ? (
                        app.status === "RUNNING" ? (
                          <a
                            href={app.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline dark:text-blue-400"
                          >
                            {app.url.replace(/^https?:\/\//, "")}
                          </a>
                        ) : (
                          <span className="text-zinc-500">
                            {app.url.replace(/^https?:\/\//, "")}
                          </span>
                        )
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-500">
                      {new Date(app.createdAt).toLocaleDateString("pt-BR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}