import type { AppStatus } from "@/types";

const STYLES: Record<AppStatus, { label: string; className: string }> = {
  QUEUED: {
    label: "Na fila",
    className: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  DEPLOYING: {
    label: "Publicando",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  },
  RUNNING: {
    label: "Em execução",
    className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  },
  BUILDING: {
    label: "Construindo",
    className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
  },
  FAILED: {
    label: "Falhou",
    className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  },
  STOPPED: {
    label: "Parado",
    className: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
};

export function StatusBadge({ status }: { status: AppStatus }) {
  const { label, className } = STYLES[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}