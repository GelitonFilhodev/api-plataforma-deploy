import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { App } from '../apps/app.entity.js';
import { EnvVarsModule } from '../env-vars/env-vars.module.js';
import { InfrastructureModule } from '../infrastructure/infrastructure.module.js';
import { DeploymentsController } from './deployments.controller.js';
import { DEPLOYMENTS_QUEUE, DeploymentsService } from './deployments.service.js';
import { Deployment } from './entities/deployment.entity.js';
import { DeploymentProcessor } from './processors/deployment.processor.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Deployment, App]),
    BullModule.registerQueue({ name: DEPLOYMENTS_QUEUE }),
    InfrastructureModule,
    EnvVarsModule,
  ],
  controllers: [DeploymentsController],
  providers: [DeploymentsService, DeploymentProcessor],
  exports: [DeploymentsService],
})
export class DeploymentsModule {}
