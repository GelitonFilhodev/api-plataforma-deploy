import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, UseGuards, UseInterceptors} from '@nestjs/common';
import type { AppView } from './app-status.enum.js';
import { AppsService } from './apps.service.js';
import { CreateAppDto } from './create-app.dto.js';
import { RolesGuard } from '../auth/guards/roles/roles.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles/roles.decorator.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuditInterceptor } from '../audit/audit.interceptor.js';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.DEVELOPER)
@UseInterceptors(AuditInterceptor)
@Controller('apps')
export class AppsController {
  constructor(private service: AppsService) {}

  @Post()
  create(@Body() dto: CreateAppDto): Promise<AppView> {
    return this.service.create(dto);
  }

  @Get()
  findAll(): Promise<AppView[]> {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<AppView> {
    return this.service.findOne(id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}