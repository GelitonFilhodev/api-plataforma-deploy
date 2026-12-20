import type { InfrastructureConfig } from './infrastructure.config.js';

/** O Traefik lê estas labels e cria a rota `https://<app>.<domínio>` sozinho. */
export function buildTraefikLabels(
  appName: string,
  containerPort: number,
  config: Pick<InfrastructureConfig, 'network' | 'baseDomain' | 'certResolver'>,
): Record<string, string> {
  const id = `terabits-${appName}`;
  const router = `traefik.http.routers.${id}`;
  return {
    'traefik.enable': 'true',
    'traefik.docker.network': config.network,
    [`${router}.rule`]: `Host(\`${appName}.${config.baseDomain}\`)`,
    [`${router}.entrypoints`]: 'websecure',
    [`${router}.tls`]: 'true',
    [`${router}.tls.certresolver`]: config.certResolver,
    [`${router}.service`]: id,
    [`traefik.http.services.${id}.loadbalancer.server.port`]:
      String(containerPort),
  };
}
