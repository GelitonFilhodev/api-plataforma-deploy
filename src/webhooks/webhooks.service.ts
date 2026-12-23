import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Repository } from 'typeorm';
import { App } from '../apps/app.entity.js';
import { DeploymentsService } from '../deployments/deployments.service.js';
import type {
  GitHubPushPayload,
  TriggeredWebhookDeployment,
  WebhookHandlingResult,
} from './interfaces/github-push-payload.interface.js';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    @InjectRepository(App)
    private readonly appsRepo: Repository<App>,
    private readonly deploymentsService: DeploymentsService,
  ) {}

  verifyGitHubSignature(
    rawBody: Buffer | undefined,
    signatureHeader: string | undefined,
  ): void {
    const secret = process.env.GITHUB_WEBHOOK_SECRET;
    if (!secret) {
      throw new InternalServerErrorException(
        'GITHUB_WEBHOOK_SECRET não configurada no ambiente do servidor.',
      );
    }

    if (!rawBody) {
      throw new InternalServerErrorException(
        'Corpo bruto (rawBody) indisponível. Habilite { rawBody: true } em src/main.ts.',
      );
    }

    if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
      throw new UnauthorizedException(
        'Cabeçalho X-Hub-Signature-256 ausente ou em formato inválido.',
      );
    }

    const expectedHash = createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    const expectedBuffer = Buffer.from(`sha256=${expectedHash}`, 'utf8');
    const receivedBuffer = Buffer.from(signatureHeader, 'utf8');

    // timingSafeEqual exige buffers de mesmo tamanho e evita ataques de timing
    const isValid =
      expectedBuffer.length === receivedBuffer.length &&
      timingSafeEqual(expectedBuffer, receivedBuffer);

    if (!isValid) {
      throw new UnauthorizedException('Assinatura X-Hub-Signature-256 inválida.');
    }
  }

  async handleGitHubEvent(
    event: string | undefined,
    deliveryId: string | undefined,
    payload: GitHubPushPayload = {},
  ): Promise<WebhookHandlingResult> {
    this.logger.log(
      `Webhook GitHub recebido (evento: ${event ?? 'desconhecido'}, delivery: ${deliveryId ?? 'n/a'})`,
    );

    if (event === 'ping') {
      return {
        status: 'pong',
        message: 'Webhook do GitHub validado com sucesso.',
      };
    }

    if (event !== 'push') {
      return {
        status: 'ignored',
        reason: `Evento '${event ?? 'desconhecido'}' ignorado.`,
      };
    }

    if (payload.deleted || !payload.after || /^0+$/.test(payload.after)) {
      return {
        status: 'ignored',
        reason: 'Evento de exclusão de branch ou commit vazio.',
      };
    }

    if (!/^[a-f0-9]{7,40}$/i.test(payload.after)) {
      throw new BadRequestException(
        'Campo "after" do webhook não contém um hash SHA-1 válido.',
      );
    }

    if (!payload.ref?.startsWith('refs/heads/')) {
      return {
        status: 'ignored',
        reason: 'Push não direcionado a uma branch (ex.: tag).',
      };
    }

    const pushedBranch = payload.ref.slice('refs/heads/'.length);
    const candidateUrls = new Set(
      [payload.repository?.clone_url, payload.repository?.html_url]
        .filter((url): url is string => Boolean(url))
        .map((url) => this.normalizeRepoUrl(url)),
    );

    if (candidateUrls.size === 0) {
      throw new BadRequestException(
        'Payload do webhook não contém URL do repositório.',
      );
    }

    const apps = await this.appsRepo.find();
    const matchingApps = apps.filter(
      (app) =>
        app.branch === pushedBranch &&
        candidateUrls.has(this.normalizeRepoUrl(app.repoUrl)),
    );

    if (matchingApps.length === 0) {
      return {
        status: 'ignored',
        reason: `Nenhuma aplicação cadastrada corresponde ao repositório e à branch '${pushedBranch}'.`,
      };
    }

    const shortCommitHash = payload.after.slice(0, 7);
    const deployments: TriggeredWebhookDeployment[] = [];

    for (const app of matchingApps) {
      const deployment = await this.deploymentsService.trigger(app.id, {
        commitHash: shortCommitHash,
      });

      deployments.push({
        appId: app.id,
        deploymentId: deployment.id,
        commitHash: deployment.commitHash,
        status: deployment.status,
      });
    }

    return {
      status: 'queued',
      triggered: deployments.length,
      deployments,
    };
  }

  private normalizeRepoUrl(url: string): string {
    return url
      .trim()
      .toLowerCase()
      .replace(/\/+$/, '')
      .replace(/\.git$/, '');
  }
}