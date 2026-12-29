import { http, ApiError } from "@/lib/http";
import { USE_MOCK } from "@/lib/config";
import { mockUsers, delay } from "@/mocks/data";
import type { LoginInput, LoginResponse } from "@/types";

const TOKEN_KEY = "token";
const USER_KEY = "user";

// Formato da resposta do POST /auth/login no backend.
interface LoginApiResponse {
  access_token?: string;
  user?: LoginResponse["user"];
}

// Lê o conteúdo (payload) de um JWT, sem validar a assinatura.
// Serve só para exibir quem está logado; quem valida o token é o backend.
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// Usado quando a resposta do login não traz o objeto "user".
function userFromToken(token: string, fallbackEmail: string): LoginResponse["user"] {
  const payload = decodeJwtPayload(token);
  const id = Number(payload?.sub ?? payload?.id);
  return {
    id: Number.isFinite(id) ? id : 0,
    email: typeof payload?.email === "string" ? payload.email : fallbackEmail,
    role: payload?.role === "ADMIN" ? "ADMIN" : "DEVELOPER",
  };
}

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
    const data = await http<LoginApiResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (!data?.access_token) {
      throw new ApiError(
        502,
        "Resposta de login inválida: o servidor não enviou o token.",
      );
    }
    result = {
      accessToken: data.access_token,
      user: data.user ?? userFromToken(data.access_token, input.email),
    };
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