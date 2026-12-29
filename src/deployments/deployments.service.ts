import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { App } from '../apps/app.entity.js';
import { EnvVarsService } from '../env-vars/env-vars.service.js';
import type { TriggerDeploymentDto } from './dto/trigger-deployment.dto.js';
import { Deployment } from './entities/deployment.entity.js';
import { DeploymentStatus } from './enums/deployment-status.enum.js';

export const DEPLOYMENTS_QUEUE = 'deployments';

export interface DeploymentJobPayload {
  deploymentId: number;
  appId: number;
  skipBuild: boolean;
}

@Injectable()
export class DeploymentsService {
  constructor(
    @InjectRepository(Deployment)
    private readonly deploymentsRepo: Repository<Deployment>,
    @InjectRepository(App)
    private readonly appsRepo: Repository<App>,
    @InjectQueue(DEPLOYMENTS_QUEUE)
    private readonly deploymentsQueue: Queue<DeploymentJobPayload>,
    private readonly envVarsService: EnvVarsService,
  ) {}

  async trigger(appId: number, dto: TriggerDeploymentDto = {}): Promise<Deployment> {
    const app = await this.appsRepo.findOne({ where: { id: appId } });
    if (!app) {
      throw new NotFoundException(`Aplicação com ID ${appId} não encontrada.`);
    }

    // Snapshot com as variáveis do app já descriptografadas; envOverrides temporários
    // têm precedência para permitir ajustes pontuais sem alterar o cadastro.
    const decryptedEnv = await this.envVarsService.getDecryptedEnvVars(app.id);
    const envSnapshot = { ...decryptedEnv, ...dto.envOverrides };

    const commitHash = dto.commitHash ?? 'HEAD';
    const deployment = this.deploymentsRepo.create({
      appId: app.id,
      commitHash,
      imageTag: null,
      status: DeploymentStatus.QUEUED,
      envSnapshot,
      buildLogs: `[queue] Deploy enfileirado para ${app.name} (branch: ${app.branch})\n`,
      isRollback: false,
    });

    const saved = await this.deploymentsRepo.save(deployment);

    await this.deploymentsQueue.add(
      'process-deployment',
      {
        deploymentId: saved.id,
        appId: app.id,
        skipBuild: false,
      },
      {
        attempts: 1,
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );

    return saved;
  }

  async rollback(appId: number, targetDeploymentId: number): Promise<Deployment> {
    const app = await this.appsRepo.findOne({ where: { id: appId } });
    if (!app) {
      throw new NotFoundException(`Aplicação com ID ${appId} não encontrada.`);
    }

    const target = await this.deploymentsRepo.findOne({
      where: { id: targetDeploymentId, appId },
    });
    if (!target) {
      throw new NotFoundException(
        `Deployment ${targetDeploymentId} não encontrado para a aplicação ${appId}.`,
      );
    }

    const isStableStatus =
      target.status === DeploymentStatus.RUNNING ||
      target.status === DeploymentStatus.SUPERSEDED;

    if (!isStableStatus) {
      throw new BadRequestException(
        `Rollback permitido apenas a partir de deploys estáveis (RUNNING ou SUPERSEDED). Status atual: ${target.status}.`,
      );
    }

    if (!target.imageTag) {
      throw new BadRequestException(
        `O deployment ${targetDeploymentId} não possui imageTag associada para rollback.`,
      );
    }

    const rollbackDeployment = this.deploymentsRepo.create({
      appId: app.id,
      commitHash: target.commitHash,
      imageTag: target.imageTag,
      status: DeploymentStatus.QUEUED,
      envSnapshot: { ...target.envSnapshot },
      buildLogs: `[queue] Rollback enfileirado para ${app.name} a partir do deployment #${target.id} (imagem: ${target.imageTag})\n`,
      isRollback: true,
    });

    const saved = await this.deploymentsRepo.save(rollbackDeployment);

    await this.deploymentsQueue.add(
      'process-deployment',
      {
        deploymentId: saved.id,
        appId: app.id,
        skipBuild: true,
      },
      {
        attempts: 1,
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );

    return saved;
  }

  async findAllByApp(appId: number): Promise<Deployment[]> {
    const appExists = await this.appsRepo.exists({ where: { id: appId } });
    if (!appExists) {
      throw new NotFoundException(`Aplicação com ID ${appId} não encontrada.`);
    }

    return this.deploymentsRepo.find({
      where: { appId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  }

  async findOne(appId: number, deploymentId: number): Promise<Deployment> {
    const deployment = await this.deploymentsRepo.findOne({
      where: { id: deploymentId, appId },
    });

    if (!deployment) {
      throw new NotFoundException(
        `Deployment ${deploymentId} não encontrado para a aplicação ${appId}.`,
      );
    }

    return deployment;
  }
}