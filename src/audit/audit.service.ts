import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity.js';
type AuditEntry = Pick<
  AuditLog,
  | 'actorId'
  | 'actorRole'
  | 'action'
  | 'appId'
  | 'envVarId'
  | 'statusCode'
>;

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
  ) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.auditRepository.insert(entry);
    } catch {
      this.logger.error(
        `Falha ao persistir auditoria: ${JSON.stringify(entry)}`,
      );
    }
  }
}