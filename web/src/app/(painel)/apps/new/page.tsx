"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createApp } from "@/services/apps";
import { ApiError } from "@/lib/http";
import {
  validateAppForm,
  type AppFormErrors,
  type AppFormValues,
} from "@/lib/validation";

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  inputMode?: "text" | "numeric" | "url";
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  inputMode = "text",
}: FieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-help`}
        className={`w-full rounded border bg-transparent px-3 py-2 text-sm ${
          error ? "border-red-500" : "dark:border-zinc-700"
        }`}
      />
      <p
        id={`${id}-help`}
        className={`text-xs ${error ? "text-red-600" : "text-zinc-500"}`}
      >
        {error ?? hint}
      </p>
    </div>
  );
}

export default function NewAppPage() {
  const router = useRouter();
  const [values, setValues] = useState<AppFormValues>({
    name: "",
    repoUrl: "",
    branch: "main",
    port: "3000",
  });
  const [fieldErrors, setFieldErrors] = useState<AppFormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(field: keyof AppFormValues) {
    return (e: ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [field]: e.target.value }));
    };
  }

  function handleNameChange(e: ChangeEvent<HTMLInputElement>) {
    const slug = e.target.value.toLowerCase().replace(/\s+/g, "-");
    setValues((v) => ({ ...v, name: slug }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const errors = validateAppForm(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await createApp({
        name: values.name.trim(),
        repoUrl: values.repoUrl.trim(),
        branch: values.branch.trim(),
        port: Number(values.port),
      });
      router.push("/apps");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível cadastrar a aplicação. Tente novamente.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <Link href="/apps" className="text-sm text-zinc-500 hover:underline">
        ← Aplicações
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nova aplicação</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Informe o repositório que a plataforma vai usar para fazer o build e o deploy.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <Field
          id="name"
          label="Nome (slug)"
          value={values.name}
          onChange={handleNameChange}
          placeholder="minha-aplicacao"
          hint="Letras minúsculas, números e hífen. Vira o endereço da aplicação."
          error={fieldErrors.name}
        />
        <Field
          id="repoUrl"
          label="URL do repositório"
          value={values.repoUrl}
          onChange={handleChange("repoUrl")}
          placeholder="https://github.com/terabits/minha-aplicacao"
          hint="Repositório Git com um Dockerfile na raiz."
          error={fieldErrors.repoUrl}
          inputMode="url"
        />
        <div className="grid grid-cols-2 gap-4">
          <Field
            id="branch"
            label="Branch"
            value={values.branch}
            onChange={handleChange("branch")}
            placeholder="main"
            error={fieldErrors.branch}
          />
          <Field
            id="port"
            label="Porta interna"
            value={values.port}
            onChange={handleChange("port")}
            placeholder="3000"
            hint="Porta que a aplicação escuta."
            error={fieldErrors.port}
            inputMode="numeric"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {submitting ? "Cadastrando..." : "Cadastrar aplicação"}
          </button>
          <Link
            href="/apps"
            className="rounded border px-4 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
}