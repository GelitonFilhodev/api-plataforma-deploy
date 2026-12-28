
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { App } from '../../apps/app.entity.js';

@Entity('env_vars')
@Unique(['appId', 'key'])
export class EnvVar {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  key: string;

  @Column({ type: 'text', select: false })
  value: string;

  @Column({ default: true })
  isSecret: boolean;

  @Column({ type: 'int' })
  appId: number;

  @ManyToOne(() => App, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'appId' })
  app: App;

  @CreateDateColumn()
  createdAt: Date;
}
