"use client";

import { useState, type FormEvent } from "react";
import {
  validateEnvForm,
  type EnvFormErrors,
  type EnvFormValues,
} from "@/lib/env-validation";

interface EnvFormProps {
  title: string;
  submitLabel: string;
  initial: EnvFormValues;
  valueHint?: string;
  existingKeys: string[];
  submitting: boolean;
  serverError: string | null;
  onSubmit: (values: EnvFormValues) => void;
  onCancel: () => void;
}

export function EnvForm({
  title,
  submitLabel,
  initial,
  valueHint,
  existingKeys,
  submitting,
  serverError,
  onSubmit,
  onCancel,
}: EnvFormProps) {
  const [values, setValues] = useState<EnvFormValues>(initial);
  const [errors, setErrors] = useState<EnvFormErrors>({});
  const [revealed, setRevealed] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validateEnvForm(values, existingKeys);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onSubmit({
      key: values.key.trim(),
      value: values.value,
      isSecret: values.isSecret,
    });
  }

  const valueType = values.isSecret && !revealed ? "password" : "text";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded border p-4 dark:border-zinc-800"
    >
      <h2 className="text-lg font-semibold">{title}</h2>

      <div className="space-y-1">
        <label htmlFor="env-key" className="text-sm font-medium">
          Chave
        </label>
        <input
          id="env-key"
          value={values.key}
          onChange={(e) => setValues((v) => ({ ...v, key: e.target.value }))}
          placeholder="DATABASE_URL"
          autoComplete="off"
          aria-invalid={errors.key ? true : undefined}
          aria-describedby="env-key-help"
          className={`w-full rounded border bg-transparent px-3 py-2 font-mono text-sm ${
            errors.key ? "border-red-500" : "dark:border-zinc-700"
          }`}
        />
        <p
          id="env-key-help"
          className={`text-xs ${errors.key ? "text-red-600" : "text-zinc-500"}`}
        >
          {errors.key ?? "Letras, números e _. Exemplo: DATABASE_URL"}
        </p>
      </div>

      <div className="space-y-1">
        <label htmlFor="env-value" className="text-sm font-medium">
          Valor
        </label>
        <div className="flex gap-2">
          <input
            id="env-value"
            type={valueType}
            value={values.value}
            onChange={(e) => setValues((v) => ({ ...v, value: e.target.value }))}
            autoComplete="off"
            aria-invalid={errors.value ? true : undefined}
            aria-describedby="env-value-help"
            className={`w-full rounded border bg-transparent px-3 py-2 font-mono text-sm ${
              errors.value ? "border-red-500" : "dark:border-zinc-700"
            }`}
          />
          {values.isSecret && (
            <button
              type="button"
              onClick={() => setRevealed((r) => !r)}
              className="rounded border px-3 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              {revealed ? "Ocultar" : "Mostrar"}
            </button>
          )}
        </div>
        <p
          id="env-value-help"
          className={`text-xs ${errors.value ? "text-red-600" : "text-zinc-500"}`}
        >
          {errors.value ?? valueHint}
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={values.isSecret}
          onChange={(e) =>
            setValues((v) => ({ ...v, isSecret: e.target.checked }))
          }
        />
        Segredo (o valor fica oculto na lista)
      </label>

      {serverError && (
        <p role="alert" className="text-sm text-red-600">
          {serverError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {submitting ? "Salvando..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded border px-4 py-2 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}