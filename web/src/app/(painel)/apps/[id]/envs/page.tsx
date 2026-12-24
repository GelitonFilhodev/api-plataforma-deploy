"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { listEnvs, createEnv, updateEnv, deleteEnv } from "@/services/envs";
import { ApiError } from "@/lib/http";
import { EnvForm } from "@/components/env-form";
import type { EnvFormValues } from "@/lib/env-validation";
import type { EnvVar } from "@/types";

const HIDDEN = "••••••••";

type FormState = { mode: "create" } | { mode: "edit"; env: EnvVar } | null;

export default function EnvsPage() {
  const app = useApp();

  const [envs, setEnvs] = useState<EnvVar[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [form, setForm] = useState<FormState>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [removingId, setRemovingId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    listEnvs(app.id)
      .then((data) => {
        if (cancelled) return;
        setEnvs(data);
        setLoadError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setLoadError("O backend ainda não possui a rota de variáveis de ambiente.");
        } else {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : "Não foi possível carregar as variáveis.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [app.id, reloadKey]);

  function refresh() {
    setReloadKey((k) => k + 1);
  }

  function handleReload() {
    setLoading(true);
    setLoadError(null);
    refresh();
  }

  function openCreate() {
    setFormError(null);
    setForm({ mode: "create" });
  }

  function openEdit(env: EnvVar) {
    setFormError(null);
    setForm({ mode: "edit", env });
  }

  function closeForm() {
    setForm(null);
    setFormError(null);
  }

  async function handleSave(values: EnvFormValues) {
    if (!form) return;
    setSaving(true);
    setFormError(null);
    try {
      if (form.mode === "create") {
        await createEnv(app.id, values);
      } else {
        await updateEnv(app.id, form.env.id, values);
      }
      closeForm();
      refresh();
    } catch (err) {
      const base =
        err instanceof ApiError ? err.message : "Não foi possível salvar a variável.";
      if (form.mode === "edit") {
        setFormError(
          `${base} A variável anterior pode ter sido removida. Confira a lista.`,
        );
        refresh();
      } else {
        setFormError(base);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(env: EnvVar) {
    setBusyId(env.id);
    setActionError(null);
    try {
      await deleteEnv(app.id, env.id);
      setRemovingId(null);
      refresh();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Não foi possível remover a variável.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const existingKeys =
    form?.mode === "edit"
      ? envs.filter((e) => e.id !== form.env.id).map((e) => e.key)
      : envs.map((e) => e.key);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Variáveis de ambiente</h2>
        <button
          onClick={openCreate}
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-black"
        >
          Adicionar variável
        </button>
      </div>

      {form && (
        <EnvForm
          key={form.mode === "edit" ? `edit-${form.env.id}` : "create"}
          title={form.mode === "edit" ? `Editar ${form.env.key}` : "Nova variável"}
          submitLabel={form.mode === "edit" ? "Salvar alterações" : "Adicionar"}
          initial={
            form.mode === "edit"
              ? {
                  key: form.env.key,
                  value: form.env.isSecret ? "" : form.env.value,
                  isSecret: form.env.isSecret,
                }
              : { key: "", value: "", isSecret: false }
          }
          valueHint={
            form.mode === "edit" && form.env.isSecret
              ? "O valor atual não é exibido. Digite o novo valor."
              : undefined
          }
          existingKeys={existingKeys}
          submitting={saving}
          serverError={formError}
          onSubmit={handleSave}
          onCancel={closeForm}
        />
      )}

      {actionError && (
        <p role="alert" className="text-sm text-red-600">
          {actionError}
        </p>
      )}

      {loading && <p className="text-sm text-zinc-500">Carregando variáveis...</p>}

      {!loading && loadError && (
        <div
          role="alert"
          className="rounded border border-red-300 p-4 text-sm dark:border-red-900"
        >
          <p className="text-red-600">{loadError}</p>
          <button
            onClick={handleReload}
            className="mt-3 rounded border px-3 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Tentar de novo
          </button>
        </div>
      )}

      {!loading && !loadError && envs.length === 0 && (
        <div className="rounded border border-dashed p-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
          Nenhuma variável cadastrada para esta aplicação.
        </div>
      )}

      {!loading && !loadError && envs.length > 0 && (
        <>
          <div className="overflow-x-auto rounded border dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-3 font-medium">Chave</th>
                  <th className="px-4 py-3 font-medium">Valor</th>
                  <th className="px-4 py-3 font-medium">Tipo</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {envs.map((env) => (
                  <tr
                    key={env.id}
                    className="border-b last:border-b-0 dark:border-zinc-800"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium">
                      {env.key}
                    </td>
                    <td className="break-all px-4 py-3 font-mono text-xs">
                      {env.isSecret ? (
                        <span className="text-zinc-500">{HIDDEN}</span>
                      ) : (
                        env.value
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${
                          env.isSecret
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {env.isSecret ? "Segredo" : "Comum"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {removingId === env.id ? (
                        <span className="inline-flex items-center gap-2 text-xs">
                          Remover?
                          <button
                            onClick={() => handleRemove(env)}
                            disabled={busyId === env.id}
                            className="rounded bg-red-600 px-2 py-1 font-medium text-white disabled:opacity-50"
                          >
                            {busyId === env.id ? "Removendo..." : "Sim"}
                          </button>
                          <button
                            onClick={() => setRemovingId(null)}
                            disabled={busyId === env.id}
                            className="rounded border px-2 py-1 disabled:opacity-50 dark:border-zinc-700"
                          >
                            Não
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEdit(env)}
                            className="rounded border px-2 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => {
                              setActionError(null);
                              setRemovingId(env.id);
                            }}
                            className="rounded border border-red-300 px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"
                          >
                            Remover
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">
            Valores de segredos nunca são exibidos depois de salvos.
          </p>
        </>
      )}
    </div>
  );
}