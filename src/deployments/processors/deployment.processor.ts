import {Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Job } from 'bullmq';
import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Repository } from 'typeorm';
import { App } from '../../apps/app.entity.js';
import { DEPLOYMENTS_QUEUE , type DeploymentJobPayload } from '../deployments.service.js';
import { Deployment } from '../entities/deployment.entity.js';
import { DeploymentStatus } from '../enums/deployment-status.enum.js';
import {
    INFRASTRUCTURE_PROVIDER,
    type InfrastructureProvider,
} from '../../infrastructure/infrastructure-provider.interface.js';

@Processor(DEPLOYMENTS_QUEUE)
export class DeploymentProcessor extends WorkerHost {
    private readonly logger = new Logger (DeploymentProcessor.name);

    constructor(
        @InjectRepository(Deployment)
        private readonly deploymentsRepo: Repository<Deployment>,
        @InjectRepository(App)
        private readonly appsRepo: Repository<App>,
        @Inject(INFRASTRUCTURE_PROVIDER)
        private readonly infraProvider: InfrastructureProvider,
    ){
        super();
    }


async process(job: Job<DeploymentJobPayload>): Promise<void> {
    const { deploymentId, appId, skipBuild } = job.data;
    this.logger.log(`Iniciando processamento do deployment #${deploymentId} (app #${appId})`);

    const deployment = await this.deploymentsRepo.findOne({ where: { id: deploymentId } });
    const app = await this.appsRepo.findOne({ where: { id: appId } });

    if (!deployment || !app) {
      throw new Error(`Deployment #${deploymentId} ou App #${appId} não encontrado no banco.`);
    }

    let logs = deployment.buildLogs ?? '';
    const appendLog = async (line: string, newStatus?: DeploymentStatus) => {
      logs += `${line}\n`;
      deployment.buildLogs = logs;
      if (newStatus) {
        deployment.status = newStatus;
      }
      await this.deploymentsRepo.save(deployment);
    };

    let workDir: string | null = null;

    try {
      // Etapa de Build (pulada automaticamente quando skipBuild = true no Rollback)
      if (!skipBuild) {
        await appendLog(
          `[build] Iniciando clone de ${app.repoUrl} (branch: ${app.branch})...`,
          DeploymentStatus.BUILDING,
        );

        workDir = await mkdtemp(join(tmpdir(), `terabits-build-${deployment.id}-`));

        const cloneOutput = await this.runCommand('git', [
          'clone',
          '--depth',
          '1',
          '--branch',
          app.branch,
          app.repoUrl,
          workDir,
        ]);
        if (cloneOutput) {
          await appendLog(cloneOutput);
        }

        // Resolve o hash real do commit caso o disparo manual tenha usado 'HEAD'
        if (deployment.commitHash === 'HEAD') {
          const resolvedHash = (
            await this.runCommand('git', ['rev-parse', '--short', 'HEAD'], workDir)
          ).trim();
          deployment.commitHash = resolvedHash;
          await appendLog(`[build] Commit resolvido: ${resolvedHash}`);
        }

        // Valida presença do Dockerfile na raiz do repositório
        const dockerfilePath = join(workDir, 'Dockerfile');
        try {
          await access(dockerfilePath);
          await appendLog('[build] Dockerfile encontrado na raiz do repositório.');
        } catch {
          throw new Error('Dockerfile não encontrado na raiz do repositório.');
        }

        // Gera a tag da imagem vinculada ao commitHash
        const sanitizedAppName = app.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
        const registryPrefix = process.env.GHCR_PREFIX
          ? `${process.env.GHCR_PREFIX.replace(/\/$/, '')}/`
          : 'terabits-local/';
        const imageTag = `${registryPrefix}${sanitizedAppName}:${deployment.commitHash}`;

        deployment.imageTag = imageTag;
        await appendLog(`[build] Construindo imagem Docker: ${imageTag}`);

        const buildOutput = await this.runCommand('docker', ['build', '-t', imageTag, '.'], workDir);
        await appendLog(buildOutput);

        // Push para GHCR quando habilitado via variável de ambiente
        if (process.env.GHCR_ENABLED === 'true') {
          await appendLog(`[registry] Enviando imagem ${imageTag} para o GHCR...`);
          const pushOutput = await this.runCommand('docker', ['push', imageTag]);
          await appendLog(pushOutput);
        } else {
          await appendLog('[registry] Push para GHCR desabilitado (GHCR_ENABLED != true).');
        }
      } else {
        await appendLog(
          `[rollback] Pulando etapa de build. Reutilizando imagem ${deployment.imageTag}.`,
        );
      }

      if (!deployment.imageTag) {
        throw new Error('Nenhuma imageTag definida para realizar o deploy.');
      }

      // Remove a versão anterior ANTES de subir a nova: evita dois containers
      // running com a mesma regra Host(...) no Traefik e garante que os logs
      // e o roteamento apontem sempre para a versão mais recente.
      await appendLog(
        `[deploy] Removendo containers anteriores de ${app.name}...`,
        DeploymentStatus.DEPLOYING,
      );
      await this.infraProvider.stopPreviousContainers(app.name, '');

      await appendLog(
        `[deploy] Provisionando container com imagem ${deployment.imageTag}...`,
        DeploymentStatus.DEPLOYING,
      );

      const deployResult = await this.infraProvider.deploy({
        appId: app.id,
        appName: app.name,
        deploymentId: deployment.id,
        imageTag: deployment.imageTag,
        containerPort: app.port,
        env: deployment.envSnapshot,
      });

      await appendLog(deployResult.logs);

      // Marca deploys anteriores em execução como SUPERSEDED
      await this.deploymentsRepo.update(
        { appId: app.id, status: DeploymentStatus.RUNNING },
        { status: DeploymentStatus.SUPERSEDED },
      );

      await appendLog(
        `[deploy] Deployment concluído com sucesso! Container ativo: ${deployResult.containerId}`,
        DeploymentStatus.RUNNING,
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Falha no deployment #${deploymentId}: ${errorMessage}`);
      await appendLog(`[error] Falha no pipeline: ${errorMessage}`, DeploymentStatus.FAILED);
      throw error;
    } finally {
      // Limpa diretório temporário de clone para não acumular arquivos na VPS
      if (workDir) {
        await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  }

  private runCommand(command: string, args: string[], cwd?: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, { cwd, shell: false });
      const chunks: string[] = [];

      child.stdout.on('data', (data: Buffer) => chunks.push(data.toString()));
      child.stderr.on('data', (data: Buffer) => chunks.push(data.toString()));

      child.on('error', (err) => {
        reject(new Error(`Falha ao executar '${command}': ${err.message}`));
      });

      child.on('close', (code) => {
        const output = chunks.join('').trim();
        if (code === 0) {
          resolve(output);
        } else {
          reject(
            new Error(
              `Comando '${command} ${args.join(' ')}' encerrou com código ${code}:\n${output}`,
            ),
          );
        }
      });
    });
  }
}