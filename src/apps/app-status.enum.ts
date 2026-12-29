import type { App } from './app.entity.js';

/**
 * Estado observado de uma aplicação. `STOPPED` é o único estado que não existe
 * como status de deployment: significa que não há container em execução.
 */
export enum AppStatus {
  QUEUED = 'QUEUED',
  BUILDING = 'BUILDING',
  DEPLOYING = 'DEPLOYING',
  RUNNING = 'RUNNING',
  FAILED = 'FAILED',
  STOPPED = 'STOPPED',
}

/** App com estado real (último deployment + container) e URL do Traefik. */
export interface AppView extends App {
  status: AppStatus;
  url: string;
}
