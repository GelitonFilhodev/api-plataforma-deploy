import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from 'typeorm';
import { UserRole } from '../../users/enums/user-role.enum.js';

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  actorId: number;

  @Column({ type: 'varchar', length: 20 })
  actorRole: UserRole;

  @Column({ length: 120 })
  action: string;

  @Column({ type: 'int', nullable: true })
  appId: number | null;

  @Column({ type: 'int', nullable: true })
  envVarId: number | null;

  @Column({ type: 'smallint' })
  statusCode: number;

  @CreateDateColumn()
  createdAt: Date;
}