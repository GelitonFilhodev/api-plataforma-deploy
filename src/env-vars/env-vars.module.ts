
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvVar } from './entities/env-var.entity.js';
import { CryptoService } from './crypto.service.js';
import { EnvVarsService } from './env-vars.service.js';
import { AppsModule } from '../apps/apps.module.js';
import { EnvVarsController } from './env-var.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuditModule } from '../audit/audit.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([EnvVar]),
    AppsModule, AuthModule, AuditModule
  ],
  controllers: [EnvVarsController],
  providers: [CryptoService, EnvVarsService],
  exports: [EnvVarsService],
})
export class EnvVarsModule {}
