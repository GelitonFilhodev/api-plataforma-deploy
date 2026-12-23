import { type InfrastructureConfig, usesTls } from './infrastructure.config.js';

/** O Traefik lê estas labels e cria a rota `<app>.<domínio>` sozinho. */
export function buildTraefikLabels(
  appName: string,
  containerPort: number,
  config: Pick<
    InfrastructureConfig,
    'network' | 'baseDomain' | 'entrypoint' | 'certResolver'
  >,
): Record<string, string> {
  const id = `terabits-${appName}`;
  const router = `traefik.http.routers.${id}`;
  const labels: Record<string, string> = {
    'traefik.enable': 'true',
    'traefik.docker.network': config.network,
    [`${router}.rule`]: `Host(\`${appName}.${config.baseDomain}\`)`,
    [`${router}.entrypoints`]: config.entrypoint,
    [`${router}.service`]: id,
    [`traefik.http.services.${id}.loadbalancer.server.port`]:
      String(containerPort),
  };
  // Com TLS ligado no entrypoint HTTP, a rota não responderia em http://.
  if (usesTls(config)) {
    labels[`${router}.tls`] = 'true';
    labels[`${router}.tls.certresolver`] = config.certResolver;
  }
  return labels;
}
