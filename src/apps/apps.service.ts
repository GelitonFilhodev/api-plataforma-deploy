import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { App } from './app.entity.js';
import type { AppView } from './app-status.enum.js';
import { AppRuntimeService } from './app-runtime.service.js';
import { CreateAppDto } from './create-app.dto.js';

@Injectable()
export class AppsService {
  constructor(
    @InjectRepository(App) private repo: Repository<App>,
    private readonly runtime: AppRuntimeService,
  ) {}

  async create(dto: CreateAppDto): Promise<AppView> {
    const app = await this.repo.save(this.repo.create(dto));
    return this.runtime.toView(app);
  }

  async findAll(): Promise<AppView[]> {
    return this.runtime.toViews(await this.repo.find());
  }

  async findOne(id: number): Promise<AppView> {
    const app = await this.repo.findOneBy({ id });
    if (!app) throw new NotFoundException('App não encontrado');
    return this.runtime.toView(app);
  }

  async remove(id: number) {
    await this.repo.remove(await this.findOne(id));
  }
}
