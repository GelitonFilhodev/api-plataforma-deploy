
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvVar } from './entities/env-var.entity.js';
import { CryptoService } from './crypto.service.js';
import { EnvVarsService } from './env-vars.service.js';
import { AppsModule } from '../apps/apps.module.js';
import { EnvVarsController } from './env-var.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([EnvVar]),
    AppsModule,
  ],
  controllers: [EnvVarsController],
  providers: [CryptoService, EnvVarsService],
  exports: [EnvVarsService],
})
export class EnvVarsModule {}
