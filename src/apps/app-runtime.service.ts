import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Deployment } from '../deployments/entities/deployment.entity.js';
import { DeploymentStatus } from '../deployments/enums/deployment-status.enum.js';
import {
  INFRASTRUCTURE_PROVIDER,
  type InfrastructureProvider,
} from '../infrastructure/infrastructure-provider.interface.js';
import {
  appUrl,
  INFRASTRUCTURE_CONFIG,
  type InfrastructureConfig,
} from '../infrastructure/infrastructure.config.js';
import type { App } from './app.entity.js';
import { AppStatus, type AppView } from './app-status.enum.js';

const IN_PROGRESS: ReadonlySet<DeploymentStatus> = new Set([
  DeploymentStatus.QUEUED,
  DeploymentStatus.BUILDING,
  DeploymentStatus.DEPLOYING,
]);

/**
 * Deriva o estado e o endereço reais de cada app a partir do último deployment,
 * do estado do container no Docker e da mesma config usada nas labels do Traefik.
 */
@Injectable()
export class AppRuntimeService {
  constructor(
    @InjectRepository(Deployment)
    private readonly deploymentsRepo: Repository<Deployment>,
    @Inject(INFRASTRUCTURE_PROVIDER)
    private readonly infraProvider: InfrastructureProvider,
    @Inject(INFRASTRUCTURE_CONFIG)
    private readonly config: InfrastructureConfig,
  ) {}

  async toView(app: App): Promise<AppView> {
    const [latest, containerState] = await Promise.all([
      this.deploymentsRepo.findOne({
        where: { appId: app.id },
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
      this.infraProvider.getContainerState(app.name),
    ]);

    return {
      ...app,
      status: this.resolveStatus(latest?.status, containerState),
      url: appUrl(app.name, this.config),
    };
  }

  async toViews(apps: App[]): Promise<AppView[]> {
    return Promise.all(apps.map((app) => this.toView(app)));
  }

  private resolveStatus(
    latestStatus: DeploymentStatus | undefined,
    containerState: 'running' | 'stopped' | null,
  ): AppStatus {
    // Enquanto o worker está construindo/publicando, o status do deployment é a
    // fonte mais precisa (inclusive na janela em que o container anterior foi
    // parado e o novo ainda está subindo).
    if (latestStatus && IN_PROGRESS.has(latestStatus)) {
      return latestStatus as unknown as AppStatus;
    }

    // Se há container em execução, o estado real do Docker prevalece sobre o
    // registro do banco (detecta container parado/crashado fora da plataforma).
    if (containerState === 'running') return AppStatus.RUNNING;
    if (containerState === 'stopped') return AppStatus.STOPPED;

    return latestStatus === DeploymentStatus.FAILED
      ? AppStatus.FAILED
      : AppStatus.STOPPED;
  }
}
