// Integrante 5 — GET /observability/metrics?app=<nome>
// Consulta o Prometheus (Integrante 6) no servidor do Next. O cAdvisor transforma a label
// "terabits.app" que o DockerVpsProvider (Integrante 2) põe nos containers em
// "container_label_terabits_app". Fica fora de /api porque /api é reescrito para a API NestJS.
import type { NextRequest } from "next/server";

const PROM = process.env.PROMETHEUS_URL ?? "http://localhost:9090";

async function query(path: string, params: Record<string, string>) {
  const res = await fetch(`${PROM}${path}?${new URLSearchParams(params)}`, { cache: "no-store" });
  const json = await res.json();
  return json?.data?.result?.[0];
}

export async function GET(request: NextRequest) {
  const app = request.nextUrl.searchParams.get("app") ?? "";
  // Mesmo formato de nome exigido pelo backend; impede injetar PromQL.
  if (!/^[a-z0-9-]+$/.test(app)) {
    return Response.json({ message: "Nome de aplicação inválido." }, { status: 400 });
  }

  const sel = `{container_label_terabits_app="${app}"}`;
  const cpu = `sum(rate(container_cpu_usage_seconds_total${sel}[1m])) * 100`;
  const now = Math.floor(Date.now() / 1000);
  const num = (r: { value?: [number, string] } | undefined) => (r?.value ? Number(r.value[1]) : null);

  try {
    const [cpuNow, mem, limit, uptime, history] = await Promise.all([
      query("/api/v1/query", { query: cpu }),
      query("/api/v1/query", { query: `sum(container_memory_working_set_bytes${sel})` }),
      query("/api/v1/query", { query: `max(container_spec_memory_limit_bytes${sel})` }),
      query("/api/v1/query", { query: `time() - max(container_start_time_seconds${sel})` }),
      query("/api/v1/query_range", { query: cpu, start: String(now - 3600), end: String(now), step: "60" }),
    ]);

    return Response.json({
      cpuPercent: num(cpuNow),
      memoryBytes: num(mem),
      memoryLimitBytes: num(limit) || null,
      uptimeSeconds: num(uptime),
      cpuHistory: (history?.values ?? []).map((v: [number, string]) => Number(v[1])),
    });
  } catch {
    return Response.json({ message: "Prometheus indisponível." }, { status: 502 });
  }
}
