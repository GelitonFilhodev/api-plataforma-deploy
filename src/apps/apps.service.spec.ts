import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRuntimeService } from './app-runtime.service.js';
import { AppsService } from './apps.service.js';
import { App } from './app.entity.js';

describe('AppsService', () => {
  let service: AppsService;

  const repositoryMock = {
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    findOneBy: vi.fn(),
    delete: vi.fn(),
    remove: vi.fn(),
  };

  const runtimeMock = {
    toView: vi.fn((app) => Promise.resolve({ ...app, status: 'STOPPED', url: '' })),
    toViews: vi.fn((apps) =>
      Promise.resolve(apps.map((app) => ({ ...app, status: 'STOPPED', url: '' }))),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          AppsService,
          {
            provide: getRepositoryToken(App),
            useValue: repositoryMock,
          },
          {
            provide: AppRuntimeService,
            useValue: runtimeMock,
          },
        ],
      }).compile();

    service = module.get<AppsService>(AppsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return all apps enriched with runtime status and url', async () => {
    const apps = [{ id: 1, name: 'app-teste' }];

    repositoryMock.find.mockResolvedValue(apps);

    expect(await service.findAll()).toEqual([
      { ...apps[0], status: 'STOPPED', url: '' },
    ]);
    expect(repositoryMock.find).toHaveBeenCalledTimes(1);
    expect(runtimeMock.toViews).toHaveBeenCalledWith(apps);
  });
});
