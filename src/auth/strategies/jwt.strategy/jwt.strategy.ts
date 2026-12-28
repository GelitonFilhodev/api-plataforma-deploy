import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../../users/users.service.js';
import { UserRole } from '../../../users/enums/user-role.enum.js';

interface JwtPayload {
  sub: string;
  role: UserRole;
}

export interface AuthenticatedUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(
  Strategy,
  'jwt',
) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        configService.getOrThrow<string>('JWT_SECRET'),
      algorithms: ['HS256'],
      issuer: 'plataforma-deploy',
      audience: 'plataforma-api',
    });
  }

  async validate(
    payload: JwtPayload,
  ): Promise<AuthenticatedUser> {
    if (
      typeof payload?.sub !== 'string' ||
      !/^[1-9]\d*$/.test(payload.sub)
    ) {
      throw new UnauthorizedException('Token inválido');
    }

    const userId = Number(payload.sub);

    if (!Number.isSafeInteger(userId)) {
      throw new UnauthorizedException('Token inválido');
    }

    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException(
        'Usuário não encontrado',
      );
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}