import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { App } from '../apps/app.entity.js';
import { DeploymentsController } from './deployments.controller.js';
import { DEPLOYMENTS_QUEUE, DeploymentsService } from './deployments.service.js';
import { Deployment } from './entities/deployment.entity.js';
import { INFRASTRUCTURE_PROVIDER } from './interfaces/infrastructure-provider.interface.js';
import { MockInfrastructureProvider } from './providers/mock-infrastructure.provider.js';
import { DeploymentProcessor } from './processors/deployment.processor.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Deployment, App]),
    BullModule.registerQueue({ name: DEPLOYMENTS_QUEUE }),
  ],
  controllers: [DeploymentsController],
  providers: [
    DeploymentsService,
    MockInfrastructureProvider,
    DeploymentProcessor,
    {
      provide: INFRASTRUCTURE_PROVIDER,
      useExisting: MockInfrastructureProvider,
    },
  ],
  exports: [DeploymentsService, INFRASTRUCTURE_PROVIDER],
})
export class DeploymentsModule {}