import { Test, type TestingModule } from '@nestjs/testing';
import type {
  CallHandler,
  ExecutionContext,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppsController } from './apps.controller.js';
import { AppsService } from './apps.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles/roles.guard.js';
import { AuditInterceptor } from '../audit/audit.interceptor.js';

describe('AppsController', () => {
  let controller: AppsController;

  const appsServiceMock = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    remove: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule =
      await Test.createTestingModule({
        controllers: [AppsController],
        providers: [
          {
            provide: AppsService,
            useValue: appsServiceMock,
          },
        ],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideInterceptor(AuditInterceptor)
        .useValue({
          intercept: (
            _context: ExecutionContext,
            next: CallHandler,
          ) => next.handle(),
        })
        .compile();

    controller = module.get<AppsController>(
      AppsController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return all apps', async () => {
    const apps = [
      {
        id: 1,
        name: 'app-teste',
      },
    ];

    appsServiceMock.findAll.mockResolvedValue(apps);

    expect(await controller.findAll()).toEqual(apps);
    expect(appsServiceMock.findAll)
      .toHaveBeenCalledTimes(1);
  });
});