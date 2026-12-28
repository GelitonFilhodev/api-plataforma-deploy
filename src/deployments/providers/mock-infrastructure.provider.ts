import { Injectable, Logger } from '@nestjs/common';
import type {
  DeployContainerInput,
  DeployContainerResult,
  InfrastructureProvider,
} from '../interfaces/infrastructure-provider.interface.js';

@Injectable()
export class MockInfrastructureProvider implements InfrastructureProvider {
  private readonly logger = new Logger(MockInfrastructureProvider.name);

  async deploy(input: DeployContainerInput): Promise<DeployContainerResult> {
    this.logger.log(
      `[MOCK] Iniciando container para ${input.appName} (imagem: ${input.imageTag}, porta: ${input.containerPort})`,
    );

    await new Promise((resolve) => setTimeout(resolve, 500));

    const fakeContainerId = `mock_${input.appName}_${input.deploymentId}_${Date.now()}`;
    const logs = [
      `[infra-mock] Criando container ${fakeContainerId}`,
      `[infra-mock] Injetando ${Object.keys(input.env).length} variáveis de ambiente`,
      `[infra-mock] Healthcheck OK na porta interna ${input.containerPort}`,
    ].join('\n');

    return { containerId: fakeContainerId, logs };
  }

  async stopPreviousContainers(appName: string, keepContainerId: string): Promise<void> {
    this.logger.log(
      `[MOCK] Encerrando containers antigos de ${appName}, mantendo ${keepContainerId}`,
    );
  }
}