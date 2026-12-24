import { http, ApiError } from "@/lib/http";
import { USE_MOCK } from "@/lib/config";
import { mockUsers, delay } from "@/mocks/data";
import type { LoginInput, LoginResponse } from "@/types";

const TOKEN_KEY = "token";
const USER_KEY = "user";

export async function login(input: LoginInput): Promise<LoginResponse> {
  let result: LoginResponse;

  if (USE_MOCK) {
    await delay();
    const found = mockUsers.find(
      (u) => u.email === input.email && u.password === input.password,
    );
    if (!found) throw new ApiError(401, "E-mail ou senha inválidos");
    result = {
      accessToken: `mock-token-${found.id}`,
      user: { id: found.id, email: found.email, role: found.role },
    };
  } else {
    result = await http<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  localStorage.setItem(TOKEN_KEY, result.accessToken);
  localStorage.setItem(USER_KEY, JSON.stringify(result.user));
  return result;
}

export function logout(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// Texto bruto salvo no navegador (ou null). Usado pelo contexto de autenticação.
export function getStoredUserRaw(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(USER_KEY);
}

export function getStoredUser(): LoginResponse["user"] | null {
  const raw = getStoredUserRaw();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}