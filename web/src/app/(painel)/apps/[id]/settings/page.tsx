"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { deleteApp } from "@/services/apps";
import { ApiError } from "@/lib/http";

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      <input
        readOnly
        value={value}
        className="w-full rounded border bg-zinc-50 px-3 py-2 text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
      />
    </label>
  );
}

export default function AppSettingsPage() {
  const app = useApp();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canDelete = typed === app.name;

  function handleCancel() {
    setConfirming(false);
    setTyped("");
    setError(null);
  }

  async function handleDelete() {
    setError(null);
    setDeleting(true);
    try {
      await deleteApp(app.id);
      router.replace("/apps");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível excluir a aplicação. Tente novamente.",
      );
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-xl space-y-10">
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Configurações gerais</h2>
        <ReadOnlyField label="Nome" value={app.name} />
        <ReadOnlyField label="URL do repositório" value={app.repoUrl} />
        <div className="grid grid-cols-2 gap-4">
          <ReadOnlyField label="Branch" value={app.branch} />
          <ReadOnlyField label="Porta interna" value={String(app.port)} />
        </div>
        <p className="text-xs text-zinc-500">
          Estes dados ainda não podem ser editados: a API só permite criar, listar, buscar e
          remover aplicações.
        </p>
      </section>

      <section className="space-y-3 rounded border border-red-300 p-4 dark:border-red-900">
        <h2 className="text-lg font-semibold text-red-600">Zona de perigo</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Excluir a aplicação a remove da plataforma. Essa ação não pode ser desfeita.
        </p>

        {!confirming ? (
          <button
            onClick={() => setConfirming(true)}
            className="rounded border border-red-500 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
          >
            Excluir aplicação
          </button>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-sm">
                Para confirmar, digite <strong>{app.name}</strong>:
              </span>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                className="w-full rounded border bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>

            {error && (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={handleDelete}
                disabled={!canDelete || deleting}
                className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {deleting ? "Excluindo..." : "Excluir definitivamente"}
              </button>
              <button
                onClick={handleCancel}
                disabled={deleting}
                className="rounded border px-4 py-2 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}