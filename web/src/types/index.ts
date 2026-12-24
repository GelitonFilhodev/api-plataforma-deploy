export interface App {
  id: number;
  name: string;
  repoUrl: string;
  branch: string;
  port: number;
  createdAt: string;
}

export type AppStatus = "RUNNING" | "BUILDING" | "FAILED" | "STOPPED";

// App enriquecido para a UI (status e url ainda não vêm da API)
export interface AppView extends App {
  status: AppStatus;
  url: string;
}

export interface CreateAppInput {
  name: string;
  repoUrl: string;
  branch?: string;
  port?: number;
}

export interface EnvVar {
  id: number;
  key: string;
  value: string; // vem mascarado quando isSecret = true
  isSecret: boolean;
}

export interface CreateEnvVarInput {
  key: string;
  value: string;
  isSecret: boolean;
}

export type Role = "ADMIN" | "DEVELOPER";

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  user: { id: number; email: string; role: Role };
}