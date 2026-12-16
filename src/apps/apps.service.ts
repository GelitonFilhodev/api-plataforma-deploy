import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { App } from './app.entity.js';
import { CreateAppDto } from './create-app.dto.js';

@Injectable()
export class AppsService {
  constructor(@InjectRepository(App) private repo: Repository<App>) {}

  create(dto: CreateAppDto) {
    return this.repo.save(this.repo.create(dto));
  }

  findAll() {
    return this.repo.find();
  }

  async findOne(id: number) {
    const app = await this.repo.findOneBy({ id });
    if (!app) throw new NotFoundException('App não encontrado');
    return app;
  }

  async remove(id: number) {
    await this.repo.remove(await this.findOne(id));
  }
}
