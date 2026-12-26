
import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Min,
  Max,
} from 'class-validator';

export class CreateAppDto {
  @IsString()
  @Matches(/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/, {
    message: 'O nome deve ser um slug válido',
  })
  name: string;

  @IsUrl(
    {
      protocols: ['https'],
      require_protocol: true,
    },
    {
      message: 'A URL do repositório deve utilizar HTTPS',
    },
  )
  repoUrl: string;

  @IsOptional()
  @IsString()
  branch?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  port?: number;
}
