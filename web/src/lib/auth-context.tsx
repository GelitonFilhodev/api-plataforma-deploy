"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  login as loginService,
  logout as logoutService,
  getStoredUserRaw,
} from "@/services/auth";
import type { LoginInput, LoginResponse } from "@/types";

type User = LoginResponse["user"];

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (input: LoginInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_EVENT = "auth-change";

function subscribe(callback: () => void) {
  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

const subscribeNoop = () => () => {};
const getServerRawUser = () => null;

function notifyAuthChange() {
  window.dispatchEvent(new Event(AUTH_EVENT));
}

function parseUser(raw: string | null): User | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, getStoredUserRaw, getServerRawUser);
  const ready = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const user = useMemo(() => parseUser(raw), [raw]);

  const login = useCallback(async (input: LoginInput) => {
    await loginService(input);
    notifyAuthChange();
  }, []);

  const logout = useCallback(() => {
    logoutService();
    notifyAuthChange();
  }, []);

  const value = useMemo(
    () => ({ user, ready, login, logout }),
    [user, ready, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de <AuthProvider>");
  return ctx;
}