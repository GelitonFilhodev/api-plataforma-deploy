import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
        ],
      }).compile();

    service = module.get<AppsService>(AppsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return all apps', async () => {
    const apps = [
      {
        id: 1,
        name: 'app-teste',
      },
    ];

    repositoryMock.find.mockResolvedValue(apps);

    expect(await service.findAll()).toEqual(apps);
    expect(repositoryMock.find).toHaveBeenCalledTimes(1);
  });
});