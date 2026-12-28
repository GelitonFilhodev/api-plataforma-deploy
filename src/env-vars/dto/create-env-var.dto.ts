
import {
  IsString,
  IsBoolean,
  IsOptional,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEnvVarDto {
  @ApiProperty({ example: 'DB_PASSWORD' })
  @IsString()
  @MaxLength(255)
  @Matches(/^[a-zA-Z_][a-zA-Z0-9_]*$/, {
    message: 'Nome da variável de ambiente inválido',
  })
  key: string;

  @ApiProperty({ example: 'senha-de-exemplo' })
  @IsString()
  @MaxLength(10000)
  value: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isSecret?: boolean;
}
