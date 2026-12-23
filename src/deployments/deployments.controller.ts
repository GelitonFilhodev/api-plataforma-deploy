import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DeploymentsService } from './deployments.service.js';
import { TriggerDeploymentDto } from './dto/trigger-deployment.dto.js';
import { Deployment } from './entities/deployment.entity.js';

@ApiTags('Deployments')
@Controller('apps/:appId/deployments')
export class DeploymentsController {
  constructor(private readonly deploymentsService: DeploymentsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Dispara um novo build e deploy assíncrono para a aplicação' })
  trigger(
    @Param('appId', ParseIntPipe) appId: number,
    @Body() dto: TriggerDeploymentDto,
  ): Promise<Deployment> {
    return this.deploymentsService.trigger(appId, dto);
  }

  @Post(':deploymentId/rollback')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Realiza rollback instantâneo reutilizando a imagem e variáveis de um deploy estável anterior',
  })
  rollback(
    @Param('appId', ParseIntPipe) appId: number,
    @Param('deploymentId', ParseIntPipe) deploymentId: number,
  ): Promise<Deployment>{
    return  this.deploymentsService.rollback(appId, deploymentId)
  }


  @Get()
  @ApiOperation({ summary: 'Lista o histórico imutável de deploys da aplicação' })
  findAll(@Param('appId', ParseIntPipe) appId: number): Promise<Deployment[]> {
    return this.deploymentsService.findAllByApp(appId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalha um deploy específico e seus logs de build' })
  findOne(
    @Param('appId', ParseIntPipe) appId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<Deployment> {
    return this.deploymentsService.findOne(appId, id);
  }
}