"use client";

// Integrante 5 — logs do container em tempo real via SSE (GET /apps/:id/logs/stream).
// A pasta se chama "live-logs" porque o .gitignore da raiz ignora pastas chamadas "logs".
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/app-context";
import { logStreamUrl } from "@/services/operacao";

export default function LiveLogsPage() {
  const app = useApp();
  const [lines, setLines] = useState<string[]>([]);
  const [online, setOnline] = useState(false);
  const boxRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const source = new EventSource(logStreamUrl(app.id));
    source.onopen = () => setOnline(true);
    source.onerror = () => setOnline(false);
    source.onmessage = (e) => setLines((prev) => [...prev, e.data].slice(-1000));
    return () => source.close();
  }, [app.id]);

  // Rolagem automática para a última linha.
  useEffect(() => {
    boxRef.current?.scrollTo(0, boxRef.current.scrollHeight);
  }, [lines]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Logs em tempo real</h2>
        <span className={`text-sm ${online ? "text-green-600" : "text-zinc-500"}`}>
          {online ? "● ao vivo" : "desconectado"}
        </span>
      </div>
      <pre ref={boxRef} className="h-[28rem] overflow-auto rounded bg-zinc-950 p-3 text-xs text-zinc-200">
        {lines.length ? lines.join("\n") : "Aguardando logs do container..."}
      </pre>
    </div>
  );
}
