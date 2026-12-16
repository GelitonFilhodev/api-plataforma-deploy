export class CreateAppDto {
  name: string;
  repoUrl: string;
  branch?: string;
  port?: number;
}
