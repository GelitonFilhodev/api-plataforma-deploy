import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.js';
import { PasswordService } from '../users/password.service.js';
import { LoginDto } from '../auth/dto/login.dto/login.dto.js';

const DUMMY_HASH =
  'scrypt:v1:' + '0'.repeat(32) + ':' + '0'.repeat(64);

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.usersService
      .findByEmailWithPassword(dto.email);

    const isPasswordValid =
      await this.passwordService.verify(
        dto.password,
        user?.passwordHash ?? DUMMY_HASH,
      );

    if (!user || !isPasswordValid) {
      throw new UnauthorizedException(
        'E-mail ou senha inválidos',
      );
    }

    const payload = {
      sub: String(user.id),
      role: user.role,
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}