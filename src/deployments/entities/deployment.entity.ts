import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { App } from '../../apps/app.entity.js';
import { DeploymentStatus } from '../enums/deployment-status.enum.js';
import { join } from 'path';

@Entity('deployments')
export class Deployment{
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({type: 'int' })
    appId!: number;

    @ManyToOne(() => App, {onDelete: 'CASCADE' })
    @JoinColumn({name: 'appId' })
    app!: App;

    @Column({ type: 'varchar', length: 64})
    commitHash!: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    imageTag!: string | null;

    @Column ({
        type: 'enum',
        enum: DeploymentStatus,
        default: DeploymentStatus.QUEUED,
    })
    status!: DeploymentStatus;

    @Column({type: 'json' })
    envSnapshot!: Record<string, string>;

    @Column({ type: 'longtext', nullable: true })
    buildLogs!: string | null;

    @Column({type: 'boolean', default: false })
    isRollback!: boolean;

    @CreateDateColumn()
    createdAt!: Date;
    
}