
import { Controller, Get, Post, Delete, Body, Param, ParseIntPipe, HttpCode, HttpStatus} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { EnvVarsService } from './env-vars.service.js';
import { CreateEnvVarDto } from './dto/create-env-var.dto.js';

@ApiTags('Env-vars')
@Controller('apps/:id/envs')
export class EnvVarsController {
  constructor(
    private readonly envVarsService: EnvVarsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Cadastrar variável de ambiente' })
  create(
    @Param('id', ParseIntPipe) appId: number,
    @Body() dto: CreateEnvVarDto,
  ) {
    return this.envVarsService.create(appId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar variáveis de ambiente' })
  findAll(
    @Param('id', ParseIntPipe) appId: number,
  ) {
    return this.envVarsService.findAll(appId);
  }

  @Delete(':envId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir variável de ambiente' })
  remove(
    @Param('id', ParseIntPipe) appId: number,
    @Param('envId', ParseIntPipe) envId: number,
  ) {
    return this.envVarsService.remove(appId, envId);
  }
}
