import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import Docker from 'dockerode';
import { createInterface } from 'node:readline';
import { PassThrough, type Readable } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';
import { Observable } from 'rxjs';
import { parseDockerLogs } from './docker-logs.js';
import type {
  DeployContainerInput,
  DeployContainerResult,
  InfrastructureProvider,
} from './infrastructure-provider.interface.js';
import {
  appUrl,
  INFRASTRUCTURE_CONFIG,
  type InfrastructureConfig,
} from './infrastructure.config.js';
import { buildTraefikLabels } from './traefik-labels.js';

export const DOCKER_CLIENT = Symbol('DOCKER_CLIENT');

/** Label que identifica de qual aplicação é cada container. */
const APP_LABEL = 'terabits.app';
const POLL_INTERVAL_MS = 500;
const STOP_TIMEOUT_SECONDS = 10;

@Injectable()
export class DockerVpsProvider implements InfrastructureProvider {
  private readonly logger = new Logger(DockerVpsProvider.name);

  constructor(
    @Inject(DOCKER_CLIENT) private readonly docker: Docker,
    @Inject(INFRASTRUCTURE_CONFIG)
    private readonly config: InfrastructureConfig,
  ) {}

  async deploy(input: DeployContainerInput): Promise<DeployContainerResult> {
    assertValidAppName(input.appName);
    const logs: string[] = [];
    const log = (message: string) => {
      this.logger.log(`${input.appName}: ${message}`);
      logs.push(`[infra] ${message}`);
    };

    log(await this.ensureImage(input.imageTag));
    await this.ensureNetwork();

    const name = `terabits-${input.appName}-${input.deploymentId}`;
    // Sobra de uma tentativa interrompida deste mesmo deploy.
    await ignoreStatus(
      this.docker.getContainer(name).remove({ force: true }),
      404,
    );

    const container = await this.docker.createContainer({
      name,
      Image: input.imageTag,
      Env: Object.entries(input.env).map(([key, value]) => `${key}=${value}`),
      Labels: {
        ...buildTraefikLabels(input.appName, input.containerPort, this.config),
        [APP_LABEL]: input.appName,
        'terabits.app-id': String(input.appId),
        'terabits.deployment-id': String(input.deploymentId),
      },
      HostConfig: {
        NetworkMode: this.config.network,
        RestartPolicy: { Name: 'unless-stopped' },
        Memory: this.config.memoryMb * 1024 * 1024,
        NanoCpus: Math.round(this.config.cpus * 1e9),
      },
    });
    log(
      `Container ${name} criado com ${Object.keys(input.env).length} variáveis de ambiente`,
    );

    try {
      await container.start();
      await this.waitUntilStable(container);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const output = await this.readLogs(container, 50).catch(() => []);
      await ignoreStatus(container.remove({ force: true }), 404);
      throw new Error(
        [`${reason}. Últimos logs do container:`, ...output].join('\n'),
        {
          cause: error,
        },
      );
    }

    log(`Aplicação no ar em ${appUrl(input.appName, this.config)}`);
    return { containerId: container.id, logs: logs.join('\n') };
  }

  async stopPreviousContainers(
    appName: string,
    keepContainerId: string,
  ): Promise<void> {
    const containers = await this.listContainers(appName);
    await this.removeAll(containers.filter(({ Id }) => Id !== keepContainerId));
  }

  async stopAndRemove(appName: string): Promise<void> {
    await this.removeAll(await this.listContainers(appName));
  }

  async getContainerState(
    appName: string,
  ): Promise<'running' | 'stopped' | null> {
    const containers = await this.listContainers(appName);
    if (containers.length === 0) return null;
    return containers.some(({ State }) => State === 'running')
      ? 'running'
      : 'stopped';
  }

  async getLogs(appName: string, tail: number): Promise<string[]> {
    return this.readLogs(await this.findCurrentContainer(appName), tail);
  }

  async streamLogs(appName: string, tail: number): Promise<Observable<string>> {
    // Fora do Observable, para o "não encontrado" virar um 404 e não um erro no meio do stream.
    const container = await this.findCurrentContainer(appName);

    return new Observable<string>((subscriber) => {
      let source: Readable | undefined;

      const open = async () => {
        source = (await container.logs({
          follow: true,
          stdout: true,
          stderr: true,
          timestamps: true,
          tail,
        })) as unknown as Readable;
        // O cliente pode ter saído enquanto o Docker respondia.
        if (subscriber.closed) {
          source.destroy();
          return;
        }

        const outputs = [new PassThrough(), new PassThrough()];
        const finished = outputs.map(
          (output) =>
            new Promise<void>((resolve) => {
              createInterface({ input: output })
                .on('line', (line) => subscriber.next(line))
                .on('close', resolve);
            }),
        );
        this.docker.modem.demuxStream(source, outputs[0], outputs[1]);
        source.on('error', (error) => subscriber.error(error));
        source.on('close', () => outputs.forEach((output) => output.end()));
        await Promise.all(finished);
        subscriber.complete();
      };

      open().catch((error) => subscriber.error(error));
      // Executado quando o cliente desconecta: encerra a conexão com o Docker.
      return () => source?.destroy();
    });
  }

  private async ensureImage(imageTag: string): Promise<string> {
    // As tags usam o hash do commit, então uma imagem local já é a versão certa.
    try {
      await this.docker.getImage(imageTag).inspect();
      return `Imagem ${imageTag} encontrada localmente`;
    } catch (error) {
      if (statusCode(error) !== 404) throw error;
    }

    const { ghcrUsername, ghcrToken } = this.config;
    // As credenciais só podem ser enviadas ao próprio GHCR.
    const useCredentials =
      imageTag.startsWith('ghcr.io/') && ghcrUsername && ghcrToken;
    const stream = await this.docker.pull(
      imageTag,
      useCredentials
        ? {
            authconfig: {
              username: ghcrUsername,
              password: ghcrToken,
              serveraddress: 'ghcr.io',
            },
          }
        : {},
    );
    await new Promise<void>((resolve, reject) => {
      this.docker.modem.followProgress(stream, (error) =>
        error ? reject(error) : resolve(),
      );
    });
    return `Imagem ${imageTag} baixada do registry`;
  }

  private async ensureNetwork(): Promise<void> {
    try {
      await this.docker.getNetwork(this.config.network).inspect();
    } catch (error) {
      if (statusCode(error) !== 404) throw error;
      // 409: outro deploy criou a rede ao mesmo tempo.
      await ignoreStatus(
        this.docker.createNetwork({ Name: this.config.network }),
        409,
      );
    }
  }

  /**
   * `start()` só garante que o processo iniciou. Aqui confirmamos que ele não caiu
   * logo em seguida e, se a imagem tiver HEALTHCHECK, que ficou saudável.
   */
  private async waitUntilStable(container: Docker.Container): Promise<void> {
    const startedAt = Date.now();
    for (;;) {
      const { State, RestartCount } = await container.inspect();
      if (!State.Running || State.Restarting || RestartCount > 0) {
        throw new Error(
          `O container encerrou ao iniciar (código ${State.ExitCode})`,
        );
      }

      const health = State.Health?.Status;
      const elapsed = Date.now() - startedAt;
      if (health === 'unhealthy')
        throw new Error('O healthcheck do container falhou');
      if (health === 'starting') {
        if (elapsed >= this.config.healthTimeoutMs) {
          throw new Error('O healthcheck do container não respondeu a tempo');
        }
      } else if (elapsed >= this.config.stableMs) {
        return;
      }
      await sleep(POLL_INTERVAL_MS);
    }
  }

  /** Containers da aplicação, do mais novo para o mais antigo. */
  private async listContainers(
    appName: string,
  ): Promise<Docker.ContainerInfo[]> {
    const containers = await this.docker.listContainers({
      all: true,
      filters: { label: [`${APP_LABEL}=${appName}`] },
    });
    return containers.sort((a, b) => b.Created - a.Created);
  }

  private async findCurrentContainer(
    appName: string,
  ): Promise<Docker.Container> {
    const containers = await this.listContainers(appName);
    const current =
      containers.find(({ State }) => State === 'running') ?? containers[0];
    if (!current) {
      throw new NotFoundException(
        `A aplicação ${appName} ainda não tem container`,
      );
    }
    return this.docker.getContainer(current.Id);
  }

  private async removeAll(containers: Docker.ContainerInfo[]): Promise<void> {
    for (const { Id } of containers) {
      const container = this.docker.getContainer(Id);
      // stop() deixa a aplicação terminar as requisições. 304: já parado. 404: já removido.
      await ignoreStatus(container.stop({ t: STOP_TIMEOUT_SECONDS }), 304, 404);
      await ignoreStatus(container.remove({ force: true }), 404);
      this.logger.log(`Container ${Id.slice(0, 12)} removido`);
    }
  }

  private async readLogs(
    container: Docker.Container,
    tail: number,
  ): Promise<string[]> {
    const raw = await container.logs({
      follow: false,
      stdout: true,
      stderr: true,
      timestamps: true,
      tail,
    });
    return parseDockerLogs(raw);
  }
}

/** O nome vira subdomínio e label do Traefik, então precisa ser um slug válido em DNS. */
function assertValidAppName(appName: string): void {
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(appName)) {
    throw new Error(
      `Nome de aplicação inválido: "${appName}". Use até 63 letras minúsculas, números e hífens, sem hífen no início ou no fim`,
    );
  }
}

function statusCode(error: unknown): number | undefined {
  return (error as { statusCode?: number } | null)?.statusCode;
}

/** Aguarda a operação, ignorando apenas as respostas esperadas do Docker. */
async function ignoreStatus(
  operation: Promise<unknown>,
  ...expected: number[]
): Promise<void> {
  try {
    await operation;
  } catch (error) {
    if (!expected.includes(statusCode(error) ?? 0)) throw error;
  }
}
