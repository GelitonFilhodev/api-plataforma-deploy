"use client";

import type { ReactNode } from "react";
import { useApp } from "@/lib/app-context";
import { StatusBadge } from "@/components/status-badge";

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded border p-4 dark:border-zinc-800">
      <dt className="text-xs uppercase text-zinc-500">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

export default function AppOverviewPage() {
  const app = useApp();
  const repoIsLink = app.repoUrl.startsWith("https://");

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Item label="Status">
          <StatusBadge status={app.status} />
        </Item>
        <Item label="Endereço">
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
        </Item>
        <Item label="Repositório">
          {repoIsLink ? (
            <a
              href={app.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-blue-600 hover:underline dark:text-blue-400"
            >
              {app.repoUrl.replace("https://", "")}
            </a>
          ) : (
            <span className="break-all">{app.repoUrl}</span>
          )}
        </Item>
        <Item label="Branch">
          <span className="font-mono text-xs">{app.branch}</span>
        </Item>
        <Item label="Porta interna">{app.port}</Item>
        <Item label="Criada em">
          {new Date(app.createdAt).toLocaleString("pt-BR")}
        </Item>
      </dl>
    </>
  );
}