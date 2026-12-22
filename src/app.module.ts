import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AppsModule } from './apps/apps.module.js';
import { BullModule } from '@nestjs/bullmq';
import { DeploymentsModule } from './deployments/deployments.module.js';
import {WebhooksModule } from './webhooks/webhooks.module.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: 'localhost',
      port: 3307,
      username: 'root',
      password: 'root',
      database: 'plataforma',
      autoLoadEntities: true,
      synchronize: true,
      extra: { allowPublicKeyRetrieval: true },
    }),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
      },
    }),
    AppsModule,
    DeploymentsModule,
    WebhooksModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
