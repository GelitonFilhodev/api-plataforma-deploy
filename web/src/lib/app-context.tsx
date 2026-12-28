"use client";

import { createContext, useContext } from "react";
import type { AppView } from "@/types";

export const AppContext = createContext<AppView | null>(null);

export function useApp(): AppView {
  const app = useContext(AppContext);
  if (!app) {
    throw new Error("useApp deve ser usado dentro do layout da aplicação");
  }
  return app;
}