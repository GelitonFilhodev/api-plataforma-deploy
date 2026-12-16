import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('apps')
export class App {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  name: string;

  @Column()
  repoUrl: string;

  @Column({ default: 'main' })
  branch: string;

  @Column({ type: 'int', default: 3000 })
  port: number;

  @CreateDateColumn()
  createdAt: Date;
}
