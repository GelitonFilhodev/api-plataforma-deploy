import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { AppsService } from './apps.service.js';
import { CreateAppDto } from './create-app.dto.js';

@Controller('apps')
export class AppsController {
  constructor(private service: AppsService) {}

  @Post()
  create(@Body() dto: CreateAppDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
