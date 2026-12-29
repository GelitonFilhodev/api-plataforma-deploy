"use client";

// Integrante 5 — CPU, memória e uptime do container (Prometheus + cAdvisor).
import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { ApiError } from "@/lib/http";
import { getMetrics } from "@/services/operacao";
import type { Metrics } from "@/types/deployments";

const mb = (b: number | null) => (b == null ? "—" : `${(b / 1024 / 1024).toFixed(0)} MB`);

export default function MetricsPage() {
  const app = useApp();
  const [m, setM] = useState<Metrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Atualiza a cada 15s.
  useEffect(() => {
    const load = () =>
      getMetrics(app.name)
        .then((data) => { setM(data); setError(null); })
        .catch((e) => setError(e instanceof ApiError ? e.message : "Erro ao carregar métricas."));
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [app.name]);

  const max = Math.max(1, ...(m?.cpuHistory ?? []));
  const uptime = m?.uptimeSeconds == null ? "—" : `${Math.floor(m.uptimeSeconds / 3600)}h ${Math.floor((m.uptimeSeconds % 3600) / 60)}m`;

  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold">Métricas</h2>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card label="CPU" value={m?.cpuPercent == null ? "—" : `${m.cpuPercent.toFixed(1)}%`} />
        <Card label="Memória" value={`${mb(m?.memoryBytes ?? null)} / ${mb(m?.memoryLimitBytes ?? null)}`} />
        <Card label="Uptime" value={uptime} />
      </div>

      {/* Gráfico simples: uso de CPU na última hora, uma barra por minuto. */}
      <div className="mt-6 rounded border p-4 dark:border-zinc-800">
        <p className="mb-2 text-xs uppercase text-zinc-500">CPU — última hora</p>
        <div className="flex h-32 items-end gap-px">
          {(m?.cpuHistory ?? []).map((v, i) => (
            <div key={i} title={`${v.toFixed(1)}%`} className="flex-1 bg-blue-500" style={{ height: `${(v / max) * 100}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border p-4 dark:border-zinc-800">
      <p className="text-xs uppercase text-zinc-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}
