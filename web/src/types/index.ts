export interface App {
  id: number;
  name: string;
  repoUrl: string;
  branch: string;
  port: number;
  createdAt: string;
}

// Espelha o estado observado pela API (último deployment + container real).
export type AppStatus =
  | "QUEUED"
  | "BUILDING"
  | "DEPLOYING"
  | "RUNNING"
  | "FAILED"
  | "STOPPED";

// Retornado pela API /apps e /apps/:id: status e url reais do ambiente.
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