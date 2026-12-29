"use client";

// Integrante 5 — histórico de deploys, "Deploy Now", rollback e logs do build.
import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { ApiError } from "@/lib/http";
import { listDeployments, rollback, triggerDeploy } from "@/services/operacao";
import type { Deployment } from "@/types/deployments";

const COLORS: Record<string, string> = {
  RUNNING: "bg-green-100 text-green-800",
  FAILED: "bg-red-100 text-red-800",
  SUPERSEDED: "bg-zinc-100 text-zinc-500",
};

export default function DeploymentsPage() {
  const app = useApp();
  const [list, setList] = useState<Deployment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<Deployment | null>(null);

  // Atualiza a cada 3s para acompanhar o status e os logs do build.
  useEffect(() => {
    const load = () =>
      listDeployments(app.id)
        .then((data) => { setList(data); setError(null); })
        .catch((e) => setError(e instanceof ApiError ? e.message : "Erro ao carregar deploys."));
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [app.id]);

  async function run(action: () => Promise<Deployment>) {
    try {
      const created = await action();
      setList((prev) => [created, ...prev]);
      setOpenId(created.id);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Falha na operação.");
    }
    setConfirm(null);
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Deployments</h2>
        <button onClick={() => run(() => triggerDeploy(app.id))} className="rounded bg-black px-4 py-2 text-sm text-white dark:bg-white dark:text-black">
          Deploy Now
        </button>
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {list.length === 0 && !error && <p className="text-sm text-zinc-500">Nenhum deploy ainda.</p>}

      <ul className="divide-y rounded border dark:divide-zinc-800 dark:border-zinc-800">
        {list.map((d) => (
          <li key={d.id} className="p-3 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-zinc-500">#{d.id}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${COLORS[d.status] ?? "bg-yellow-100 text-yellow-800"}`}>{d.status}</span>
              {d.isRollback && <span className="text-xs text-purple-600">rollback</span>}
              <span className="font-mono text-xs">{d.commitHash.slice(0, 7)}</span>
              <span className="font-mono text-xs text-zinc-500">{d.imageTag ?? "—"}</span>
              <span className="text-xs text-zinc-500">{new Date(d.createdAt).toLocaleString("pt-BR")}</span>
              <span className="ml-auto flex gap-2">
                <button onClick={() => setOpenId(openId === d.id ? null : d.id)} className="rounded border px-2 py-1 text-xs dark:border-zinc-700">
                  Logs do build
                </button>
                {d.status === "SUPERSEDED" && d.imageTag && (
                  <button onClick={() => setConfirm(d)} className="rounded border border-purple-300 px-2 py-1 text-xs text-purple-700">
                    Rollback
                  </button>
                )}
              </span>
            </div>
            {openId === d.id && (
              <pre className="mt-3 max-h-80 overflow-auto rounded bg-zinc-950 p-3 text-xs text-zinc-200">{d.buildLogs || "Sem logs ainda."}</pre>
            )}
          </li>
        ))}
      </ul>

      {confirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded bg-white p-6 dark:bg-zinc-900">
            <h3 className="font-semibold">Confirmar rollback</h3>
            <p className="mt-2 text-sm text-zinc-500">
              Voltar para o deploy #{confirm.id} ({confirm.imageTag}), sem novo build?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setConfirm(null)} className="rounded border px-3 py-1.5 text-sm dark:border-zinc-700">Cancelar</button>
              <button onClick={() => run(() => rollback(app.id, confirm.id))} className="rounded bg-red-600 px-3 py-1.5 text-sm text-white">Confirmar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
