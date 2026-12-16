import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
