import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Docker from 'dockerode';
import { App } from '../apps/app.entity.js';
import { DOCKER_CLIENT, DockerVpsProvider } from './docker-vps.provider.js';
import { INFRASTRUCTURE_PROVIDER } from './infrastructure-provider.interface.js';
import {
  INFRASTRUCTURE_CONFIG,
  loadInfrastructureConfig,
} from './infrastructure.config.js';
import { InfrastructureController } from './infrastructure.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([App])],
  controllers: [InfrastructureController],
  providers: [
    // Usa o socket padrão do sistema ou o DOCKER_HOST, se estiver definido.
    { provide: DOCKER_CLIENT, useFactory: () => new Docker() },
    {
      provide: INFRASTRUCTURE_CONFIG,
      useFactory: () => loadInfrastructureConfig(),
    },
    // Para migrar para K3s, basta trocar a classe aqui.
    { provide: INFRASTRUCTURE_PROVIDER, useClass: DockerVpsProvider },
  ],
  exports: [INFRASTRUCTURE_PROVIDER, INFRASTRUCTURE_CONFIG],
})
export class InfrastructureModule {}
