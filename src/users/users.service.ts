
import {
  Injectable,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, QueryFailedError } from 'typeorm';
import { isEmail } from 'class-validator';
import { User } from './entities/user.entity.js';
import { UserRole } from './enums/user-role.enum.js';
import { PasswordService } from './password.service.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    private readonly passwordService: PasswordService,
  ) {}

  async create(
    name: string,
    email: string,
    password: string,
    role: UserRole = UserRole.DEVELOPER,
  ) {
    const normalizedEmail = email.trim().toLowerCase();

    if (!isEmail(normalizedEmail) || normalizedEmail.length > 254) {
      throw new BadRequestException('E-mail inválido');
    }

    if (!name.trim() || name.trim().length > 120) {
      throw new BadRequestException('Nome inválido');
    }

    if (password.length < 15 || password.length > 128) {
      throw new BadRequestException(
        'A senha deve conter entre 15 e 128 caracteres',
      );
    }

    const existing = await this.repo.findOneBy({
      email: normalizedEmail,
    });

    if (existing) {
      throw new ConflictException('E-mail já cadastrado');
    }

    const passwordHash =
      await this.passwordService.hash(password);

    const user = this.repo.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
    });

    try {
      const saved = await this.repo.save(user);

      return {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        createdAt: saved.createdAt,
      };
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException('E-mail já cadastrado');
      }

      throw error;
    }
  }

  async findByEmailWithPassword(email: string) {
    return this.repo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', {
        email: email.trim().toLowerCase(),
      })
      .getOne();
  }

  async findById(id: number) {
    return this.repo.findOneBy({ id });
  }
}
