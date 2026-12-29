import { NestFactory } from '@nestjs/core';
import { ConflictException } from '@nestjs/common';
import { AppModule } from '../app.module.js';
import { UsersService } from './users.service.js';
import { UserRole } from './enums/user-role.enum.js';

async function bootstrap() {
  const name = process.env.USER_SEED_NAME;
  const email = process.env.USER_SEED_EMAIL;
  const password = process.env.USER_SEED_PASSWORD;
  const role = process.argv[2];

  if (
    role !== UserRole.ADMIN &&
    role !== UserRole.DEVELOPER
  ) {
    console.error('Perfil de usuário inválido.');
    process.exitCode = 1;
    return;
  }

  if (!name || !email || !password) {
    console.error('Informe as credenciais do usuário.');
    process.exitCode = 1;
    return;
  }

  const app = await NestFactory.createApplicationContext(
    AppModule,
  );

  try {
    const usersService = app.get(UsersService);

    const user = await usersService.create(
      name,
      email,
      password,
      role,
    );

    console.log('Usuário criado com sucesso!');
    console.log(`ID: ${user.id}`);
    console.log(`E-mail: ${user.email}`);
    console.log(`Role: ${user.role}`);
  } finally {
    await app.close();
  }
}

bootstrap().catch((error: unknown) => {
  if (error instanceof ConflictException) {
    console.error('Este usuário já está cadastrado.');
  } else {
    console.error('Não foi possível criar o usuário.');
  }

  process.exitCode = 1;
});