import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Deployment } from '../deployments/entities/deployment.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { InfrastructureModule } from '../infrastructure/infrastructure.module.js';
import { App } from './app.entity.js';
import { AppRuntimeService } from './app-runtime.service.js';
import { AppsController } from './apps.controller.js';
import { AppsService } from './apps.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([App, Deployment]),
    AuthModule,
    AuditModule,
    InfrastructureModule,
  ],
  controllers: [AppsController],
  providers: [AppsService, AppRuntimeService],
  exports: [AppsService],
})
export class AppsModule {}
