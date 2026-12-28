export const INFRASTRUCTURE_CONFIG = Symbol('INFRASTRUCTURE_CONFIG');

export interface InfrastructureConfig {
  /** Rede compartilhada entre o Traefik e as aplicações. */
  network: string;
  /** Cada aplicação fica em `<nome>.<baseDomain>`. */
  baseDomain: string;
  /**
   * Entrypoint do Traefik: `web` (HTTP, uso local) ou `websecure` (HTTPS, VPS).
   * As labels de TLS e do certresolver só entram fora do `web`.
   */
  entrypoint: string;
  /** Nome do certresolver configurado no Traefik. */
  certResolver: string;
  memoryMb: number;
  cpus: number;
  /** Tempo que o container precisa ficar de pé para o deploy ser aceito. */
  stableMs: number;
  /** Tempo máximo de espera quando a imagem define um HEALTHCHECK. */
  healthTimeoutMs: number;
  /** Credenciais do GHCR, necessárias só para imagens privadas. */
  ghcrUsername?: string;
  ghcrToken?: string;
}

/** No entrypoint `web` a rota é só HTTP; nos demais, HTTPS. */
export function usesTls(config: Pick<InfrastructureConfig, 'entrypoint'>) {
  return config.entrypoint !== 'web';
}

/** Endereço público da aplicação. */
export function appUrl(
  appName: string,
  config: Pick<InfrastructureConfig, 'baseDomain' | 'entrypoint'>,
): string {
  const scheme = usesTls(config) ? 'https' : 'http';
  return `${scheme}://${appName}.${config.baseDomain}`;
}

export function loadInfrastructureConfig(
  env: NodeJS.ProcessEnv = process.env,
): InfrastructureConfig {
  return {
    network: env.PROXY_NETWORK || 'terabits-proxy-net',
    baseDomain: env.BASE_DOMAIN || 'localhost',
    entrypoint: env.TRAEFIK_ENTRYPOINT || 'websecure',
    certResolver: env.TRAEFIK_CERT_RESOLVER || 'letsencrypt',
    memoryMb: positiveNumber(env, 'CONTAINER_MEMORY_MB', 512),
    cpus: positiveNumber(env, 'CONTAINER_CPUS', 0.5),
    stableMs: positiveNumber(env, 'DEPLOY_STABLE_MS', 5_000),
    healthTimeoutMs: positiveNumber(env, 'DEPLOY_HEALTH_TIMEOUT_MS', 60_000),
    ghcrUsername: env.GHCR_USERNAME || undefined,
    ghcrToken: env.GHCR_TOKEN || undefined,
  };
}

// Um valor inválido viraria "sem limite" no Docker, então é melhor falhar ao iniciar.
function positiveNumber(
  env: NodeJS.ProcessEnv,
  key: string,
  fallback: number,
): number {
  if (!env[key]) return fallback;
  const value = Number(env[key]);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      `${key} deve ser um número maior que zero (recebido: "${env[key]}")`,
    );
  }
  return value;
}
