import type { Observable } from 'rxjs';

/** Token de injeção: interfaces não existem em tempo de execução, então o Nest precisa dele. */
export const INFRASTRUCTURE_PROVIDER = Symbol('INFRASTRUCTURE_PROVIDER');

export interface DeployContainerInput {
  appId: number;
  appName: string;
  deploymentId: number;
  imageTag: string;
  containerPort: number;
  /** Variáveis de ambiente já descriptografadas. */
  env: Record<string, string>;
}

export interface DeployContainerResult {
  containerId: string;
  logs: string;
}

/**
 * Contrato entre a API e o lugar onde as aplicações rodam.
 * Hoje é o Docker da VPS; no futuro pode ser K3s ou nuvem, sem mudar quem usa.
 */
export interface InfrastructureProvider {
  /** Sobe a nova versão. Não remove a anterior: se falhar, ela continua no ar. */
  deploy(input: DeployContainerInput): Promise<DeployContainerResult>;

  /** Remove as versões antigas da aplicação, mantendo só o container informado. */
  stopPreviousContainers(
    appName: string,
    keepContainerId: string,
  ): Promise<void>;

  /** Tira a aplicação do ar, removendo todos os containers dela. */
  stopAndRemove(appName: string): Promise<void>;

  /** Estado real dos containers da aplicação: `null` se nunca foi implantada. */
  getContainerState(
    appName: string,
  ): Promise<'running' | 'stopped' | null>;

  /** Últimas `tail` linhas de log. */
  getLogs(appName: string, tail: number): Promise<string[]>;

  /** Últimas `tail` linhas e, depois, cada linha nova em tempo real. */
  streamLogs(appName: string, tail: number): Promise<Observable<string>>;
}
