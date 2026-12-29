
import { Controller, Get, Post, Delete, Body, Param, ParseIntPipe, HttpCode, HttpStatus, UseInterceptors} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { EnvVarsService } from './env-vars.service.js';
import { CreateEnvVarDto } from './dto/create-env-var.dto.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
import { ApiBearerAuth } from '@nestjs/swagger';
import { UseGuards } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles/roles.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { AuditInterceptor } from '../audit/audit.interceptor.js';

@ApiTags('Env-vars')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.DEVELOPER)
@UseInterceptors(AuditInterceptor)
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
