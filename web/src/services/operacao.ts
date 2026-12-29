// Integrante 5 — chamadas da Frente de Operação.
// Deployments e rollback: módulo deployments do backend (Integrante 3).
// Logs: módulo infrastructure do backend (Integrante 2).
// Métricas: rota /observability/metrics do próprio frontend, que consulta o Prometheus (Integrante 6).
import { http, ApiError } from "@/lib/http";
import { USE_MOCK } from "@/lib/config";
import type { Deployment, Metrics } from "@/types/deployments";

const mock: Deployment[] = [
  { id: 2, appId: 1, commitHash: "9f3c2a1", imageTag: "terabits-local/app:9f3c2a1", status: "RUNNING", buildLogs: "[build] Construindo imagem...\n[deploy] Container no ar.", isRollback: false, createdAt: new Date().toISOString() },
  { id: 1, appId: 1, commitHash: "4ac91be", imageTag: "terabits-local/app:4ac91be", status: "SUPERSEDED", buildLogs: "[build] Construindo imagem...", isRollback: false, createdAt: new Date(Date.now() - 864e5).toISOString() },
];

export function listDeployments(appId: number): Promise<Deployment[]> {
  if (USE_MOCK) return Promise.resolve(mock);
  return http<Deployment[]>(`/apps/${appId}/deployments`);
}

export function triggerDeploy(appId: number): Promise<Deployment> {
  if (USE_MOCK) return Promise.reject(new ApiError(501, "Indisponível no modo mock."));
  return http<Deployment>(`/apps/${appId}/deployments`, { method: "POST", body: "{}" });
}

export function rollback(appId: number, deploymentId: number): Promise<Deployment> {
  if (USE_MOCK) return Promise.reject(new ApiError(501, "Indisponível no modo mock."));
  return http<Deployment>(`/apps/${appId}/deployments/${deploymentId}/rollback`, { method: "POST" });
}

/** URL do SSE de logs. Passa pelo rewrite /api, ou vai direto à API se NEXT_PUBLIC_API_URL existir. */
export function logStreamUrl(appId: number): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "/api";
  return `${base}/apps/${appId}/logs/stream?tail=200`;
}

export async function getMetrics(appName: string): Promise<Metrics> {
  const res = await fetch(`/observability/metrics?app=${encodeURIComponent(appName)}`, { cache: "no-store" });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.message ?? "Erro ao carregar métricas.");
  return body as Metrics;
}
