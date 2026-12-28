import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { UsersModule } from '../users/users.module.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtAuthGuard } from './guards/jwt-auth/jwt-auth.guard.js';
import { JwtStrategy } from './strategies/jwt.strategy/jwt.strategy.js';
import { RolesGuard } from './guards/roles/roles.guard.js';

@Module({
  imports: [
    UsersModule,
    PassportModule,

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (
        configService: ConfigService,
      ): JwtModuleOptions => {
        const secret =
          configService.getOrThrow<string>('JWT_SECRET');

        const decoded = Buffer.from(secret, 'base64');

        if (
          decoded.length !== 32 ||
          decoded.toString('base64') !== secret
        ) {
          throw new Error(
            'JWT_SECRET deve conter 32 bytes em Base64',
          );
        }

        return {
          secret,
          signOptions: {
            algorithm: 'HS256',
            expiresIn: '15m',
            issuer: 'plataforma-deploy',
            audience: 'plataforma-api',
          },
        };
      },
    }),
  ],
   controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard
  ],
  exports: [JwtAuthGuard],
})
export class AuthModule {}