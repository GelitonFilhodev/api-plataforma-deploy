import type { ReactNode } from "react";
import { RequireAuth } from "@/components/require-auth";

export default function PainelLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>{children}</RequireAuth>;
}