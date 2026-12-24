import type { App, EnvVar, Role } from "@/types";

export const delay = (ms = 300) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const SECRET_MASK = "••••••••";

export const mockApps: App[] = [
  {
    id: 1,
    name: "site-institucional",
    repoUrl: "https://github.com/terabits/site-institucional",
    branch: "main",
    port: 3000,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: 2,
    name: "api-clientes",
    repoUrl: "https://github.com/terabits/api-clientes",
    branch: "develop",
    port: 8080,
    createdAt: "2026-12-05T14:30:00.000Z",
  },
  {
    id: 3,
    name: "painel-financeiro",
    repoUrl: "https://github.com/terabits/painel-financeiro",
    branch: "main",
    port: 3000,
    createdAt: "2026-12-10T09:15:00.000Z",
  },
];

export const mockEnvs: Record<number, EnvVar[]> = {
  1: [
    { id: 1, key: "NODE_ENV", value: "production", isSecret: false },
    { id: 2, key: "API_KEY", value: "sk_live_123456", isSecret: true },
  ],
  2: [
    { id: 3, key: "DB_HOST", value: "mysql", isSecret: false },
    { id: 4, key: "DB_PASSWORD", value: "senha-super-secreta", isSecret: true },
  ],
};

export const mockUsers: {
  id: number;
  email: string;
  password: string;
  role: Role;
}[] = [
  { id: 1, email: "admin@terabits.com", password: "admin123", role: "ADMIN" },
  { id: 2, email: "dev@terabits.com", password: "dev123", role: "DEVELOPER" },
];