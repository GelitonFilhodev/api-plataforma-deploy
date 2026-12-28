import { http, ApiError } from "@/lib/http";
import { USE_MOCK } from "@/lib/config";
import { mockEnvs, delay, SECRET_MASK } from "@/mocks/data";
import type { EnvVar, CreateEnvVarInput } from "@/types";

const store: Record<number, EnvVar[]> = structuredClone(mockEnvs);
let nextEnvId = 100;

const maskIfSecret = (env: EnvVar): EnvVar =>
  env.isSecret ? { ...env, value: SECRET_MASK } : env;

export async function listEnvs(appId: number): Promise<EnvVar[]> {
  if (USE_MOCK) {
    await delay();
    return (store[appId] ?? []).map(maskIfSecret);
  }
  return http<EnvVar[]>(`/apps/${appId}/envs`);
}

export async function createEnv(
  appId: number,
  input: CreateEnvVarInput,
): Promise<EnvVar> {
  if (USE_MOCK) {
    await delay();
    const list = store[appId] ?? [];
    if (list.some((e) => e.key === input.key)) {
      throw new ApiError(409, "Já existe uma variável com essa chave");
    }
    const env: EnvVar = { id: nextEnvId++, ...input };
    store[appId] = [...list, env];
    return maskIfSecret(env);
  }
  return http<EnvVar>(`/apps/${appId}/envs`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteEnv(appId: number, envId: number): Promise<void> {
  if (USE_MOCK) {
    await delay();
    store[appId] = (store[appId] ?? []).filter((e) => e.id !== envId);
    return;
  }
  await http<void>(`/apps/${appId}/envs/${envId}`, { method: "DELETE" });
}

// O plano do Integrante 1 não prevê PATCH. Editar = apagar e recriar.
export async function updateEnv(
  appId: number,
  envId: number,
  input: CreateEnvVarInput,
): Promise<EnvVar> {
  await deleteEnv(appId, envId);
  return createEnv(appId, input);
}