
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, QueryFailedError } from 'typeorm';
import { EnvVar } from './entities/env-var.entity.js';
import { CreateEnvVarDto } from './dto/create-env-var.dto.js';
import { CryptoService } from './crypto.service.js';
import { AppsService } from '../apps/apps.service.js';

@Injectable()
export class EnvVarsService {
  constructor(
    @InjectRepository(EnvVar)
    private readonly repo: Repository<EnvVar>,
    private readonly appsService: AppsService,
    private readonly cryptoService: CryptoService,
  ) {}

  async create(appId: number, dto: CreateEnvVarDto) {
    await this.appsService.findOne(appId);

    const existing = await this.repo.findOneBy({
      appId,
      key: dto.key,
    });

    if (existing) {
      throw new ConflictException(
        'Já existe uma variável com essa chave nesta aplicação',
      );
    }

    const isSecret = dto.isSecret ?? true;

    const envVar = this.repo.create({
      appId,
      key: dto.key,
      value: isSecret
        ? this.cryptoService.encrypt(dto.value)
        : dto.value,
      isSecret,
    });

    try {
      const saved = await this.repo.save(envVar);
      return this.toResponse(saved);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException(
          'Já existe uma variável com essa chave nesta aplicação',
        );
      }

      throw error;
    }
  }

  async findAll(appId: number) {
    await this.appsService.findOne(appId);

    const envVars = await this.findWithValues(appId);

    return envVars.map((envVar) => this.toResponse(envVar));
  }

  async remove(appId: number, envId: number) {
    await this.appsService.findOne(appId);

    const result = await this.repo.delete({
      id: envId,
      appId,
    });

    if (!result.affected) {
      throw new NotFoundException(
        'Variável de ambiente não encontrada',
      );
    }
  }

  async getDecryptedEnvVars(
    appId: number,
  ): Promise<Record<string, string>> {
    await this.appsService.findOne(appId);

    const envVars = await this.findWithValues(appId);

    return Object.fromEntries(
      envVars.map((envVar) => [
        envVar.key,
        envVar.isSecret
          ? this.cryptoService.decrypt(envVar.value)
          : envVar.value,
      ]),
    );
  }

  private async findWithValues(appId: number) {
    return this.repo
      .createQueryBuilder('env')
      .addSelect('env.value')
      .where('env.appId = :appId', { appId })
      .orderBy('env.id', 'ASC')
      .getMany();
  }

  private toResponse(envVar: EnvVar) {
    return {
      id: envVar.id,
      appId: envVar.appId,
      key: envVar.key,
      value: envVar.isSecret ? '********' : envVar.value,
      isSecret: envVar.isSecret,
      createdAt: envVar.createdAt,
    };
  }
}
