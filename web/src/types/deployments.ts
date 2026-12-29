// Integrante 5 — espelha a entidade Deployment do backend (src/deployments).
export type DeploymentStatus =
  | "QUEUED"
  | "BUILDING"
  | "DEPLOYING"
  | "RUNNING"
  | "FAILED"
  | "SUPERSEDED";

export interface Deployment {
  id: number;
  appId: number;
  commitHash: string;
  imageTag: string | null;
  status: DeploymentStatus;
  buildLogs: string | null;
  isRollback: boolean;
  createdAt: string;
}

export interface Metrics {
  cpuPercent: number | null;
  memoryBytes: number | null;
  memoryLimitBytes: number | null;
  uptimeSeconds: number | null;
  cpuHistory: number[];
}
