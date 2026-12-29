import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Deployment } from '../deployments/entities/deployment.entity.js';
import { DeploymentStatus } from '../deployments/enums/deployment-status.enum.js';
import { INFRASTRUCTURE_PROVIDER } from '../infrastructure/infrastructure-provider.interface.js';
import {
  INFRASTRUCTURE_CONFIG,
  loadInfrastructureConfig,
} from '../infrastructure/infrastructure.config.js';
import { AppRuntimeService } from './app-runtime.service.js';
import { AppStatus } from './app-status.enum.js';
import type { App } from './app.entity.js';

const app: App = {
  id: 3,
  name: 'loja',
  repoUrl: 'https://github.com/exemplo/loja.git',
  branch: 'main',
  port: 8080,
  createdAt: new Date(),
};

describe('AppRuntimeService', () => {
  let service: AppRuntimeService;

  const deploymentsRepo = { findOne: vi.fn() };
  const infraProvider = { getContainerState: vi.fn() };
  let config: ReturnType<typeof loadInfrastructureConfig>;

  async function setup(env: NodeJS.ProcessEnv = {}) {
    config = loadInfrastructureConfig(env);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppRuntimeService,
        { provide: getRepositoryToken(Deployment), useValue: deploymentsRepo },
        { provide: INFRASTRUCTURE_PROVIDER, useValue: infraProvider },
        { provide: INFRASTRUCTURE_CONFIG, useValue: config },
      ],
    }).compile();
    service = module.get<AppRuntimeService>(AppRuntimeService);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    deploymentsRepo.findOne.mockResolvedValue(null);
    infraProvider.getContainerState.mockResolvedValue(null);
  });

  it('retorna STOPPED e a URL real quando nunca houve deploy', async () => {
    await setup({ BASE_DOMAIN: 'exemplo.com', TRAEFIK_ENTRYPOINT: 'websecure' });

    expect(await service.toView(app)).toMatchObject({
      id: 3,
      status: AppStatus.STOPPED,
      url: 'https://loja.exemplo.com',
    });
    expect(infraProvider.getContainerState).toHaveBeenCalledWith('loja');
  });

  it('usa http quando o entrypoint é web (ambiente local)', async () => {
    await setup({ BASE_DOMAIN: 'localhost', TRAEFIK_ENTRYPOINT: 'web' });

    expect((await service.toView(app)).url).toBe('http://loja.localhost');
  });

  it('retorna BUILDING/DEPLOYING/QUEUED durante um deploy em andamento', async () => {
    await setup({ BASE_DOMAIN: 'exemplo.com' });
    deploymentsRepo.findOne.mockResolvedValue({
      status: DeploymentStatus.DEPLOYING,
    });
    infraProvider.getContainerState.mockResolvedValue('running');

    expect((await service.toView(app)).status).toBe(AppStatus.DEPLOYING);
  });

  it('retorna FAILED quando o último deploy falhou e não há container', async () => {
    await setup({ BASE_DOMAIN: 'exemplo.com' });
    deploymentsRepo.findOne.mockResolvedValue({
      status: DeploymentStatus.FAILED,
    });

    expect((await service.toView(app)).status).toBe(AppStatus.FAILED);
  });

  it('reflete o container real: RUNNING se estiver de pé, STOPPED se caiu', async () => {
    await setup({ BASE_DOMAIN: 'exemplo.com' });
    deploymentsRepo.findOne.mockResolvedValue({
      status: DeploymentStatus.RUNNING,
    });

    infraProvider.getContainerState.mockResolvedValue('running');
    expect((await service.toView(app)).status).toBe(AppStatus.RUNNING);

    infraProvider.getContainerState.mockResolvedValue('stopped');
    expect((await service.toView(app)).status).toBe(AppStatus.STOPPED);
  });
});
