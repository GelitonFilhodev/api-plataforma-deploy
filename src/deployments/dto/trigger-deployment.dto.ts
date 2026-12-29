import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, Matches } from 'class-validator';

export class TriggerDeploymentDto {
  @ApiPropertyOptional({
    description: 'Hash curto ou completo do commit (opcional em disparos manuais)',
    example: 'a1b2c3d',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{7,40}$/i, {
    message: 'commitHash deve ser um hash hexadecimal SHA-1 válido (7 a 40 caracteres)',
  })
  commitHash?: string;

  @ApiPropertyOptional({
    description: 'Sobrescritas pontuais de variáveis de ambiente (mescladas sobre as env-vars cadastradas e descriptografadas do app)',
    example: { NODE_ENV: 'production' },
  })
  @IsOptional()
  @IsObject()
  envOverrides?: Record<string, string>;
}