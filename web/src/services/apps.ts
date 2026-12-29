import { http, ApiError } from "@/lib/http";
import { USE_MOCK } from "@/lib/config";
import { mockApps, delay } from "@/mocks/data";
import type { App, AppView, CreateAppInput } from "@/types";

// No modo mock não existe runtime de verdade: sem status nem URL fabricados.
function toMockView(app: App): AppView {
  return { ...app, status: "STOPPED", url: "" };
}

let apps: App[] = [...mockApps];
let nextId = Math.max(0, ...mockApps.map((a) => a.id)) + 1;

export async function listApps(): Promise<AppView[]> {
  if (USE_MOCK) {
    await delay();
    return apps.map(toMockView);
  }
  return http<AppView[]>("/apps");
}

export async function getApp(id: number): Promise<AppView> {
  if (USE_MOCK) {
    await delay();
    const app = apps.find((a) => a.id === id);
    if (!app) throw new ApiError(404, "App não encontrado");
    return toMockView(app);
  }
  return http<AppView>(`/apps/${id}`);
}

export async function createApp(input: CreateAppInput): Promise<AppView> {
  if (USE_MOCK) {
    await delay();
    if (apps.some((a) => a.name === input.name)) {
      throw new ApiError(409, "Já existe uma aplicação com esse nome");
    }
    const app: App = {
      id: nextId++,
      name: input.name,
      repoUrl: input.repoUrl,
      branch: input.branch ?? "main",
      port: input.port ?? 3000,
      createdAt: new Date().toISOString(),
    };
    apps = [...apps, app];
    return toMockView(app);
  }
  return http<AppView>("/apps", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteApp(id: number): Promise<void> {
  if (USE_MOCK) {
    await delay();
    apps = apps.filter((a) => a.id !== id);
    return;
  }
  await http<void>(`/apps/${id}`, { method: "DELETE" });
}
