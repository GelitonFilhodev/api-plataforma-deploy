import { IsInt, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateAppDto {
  @IsString()
  name: string;

  @IsUrl()
  repoUrl: string;

  @IsOptional()
  @IsString()
  branch?: string;

  @IsOptional()
  @IsInt()
  port?: number;
}
