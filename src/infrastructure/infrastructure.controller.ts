import {
  Controller,
  DefaultValuePipe,
  Get,
  Inject,
  type MessageEvent,
  Param,
  ParseIntPipe,
  Query,
  Sse,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { map, type Observable } from 'rxjs';
import { AppsService } from '../apps/apps.service.js';
import {
  INFRASTRUCTURE_PROVIDER,
  type InfrastructureProvider,
} from './infrastructure-provider.interface.js';

const DEFAULT_TAIL = 200;
const MAX_TAIL = 5000;

@ApiTags('Logs')
@Controller('apps')
export class InfrastructureController {
  constructor(
    private readonly apps: AppsService,
    @Inject(INFRASTRUCTURE_PROVIDER)
    private readonly infra: InfrastructureProvider,
  ) {}

  @Get(':id/logs')
  @ApiOperation({ summary: 'Últimas linhas de log da aplicação' })
  @ApiQuery({
    name: 'tail',
    required: false,
    type: Number,
    example: DEFAULT_TAIL,
  })
  async getLogs(
    @Param('id', ParseIntPipe) id: number,
    @Query('tail', new DefaultValuePipe(DEFAULT_TAIL), ParseIntPipe)
    tail: number,
  ): Promise<{ lines: string[] }> {
    const app = await this.apps.findOne(id);
    return { lines: await this.infra.getLogs(app.name, clampTail(tail)) };
  }

  @Sse(':id/logs/stream')
  @ApiOperation({
    summary: 'Logs da aplicação em tempo real (Server-Sent Events)',
  })
  @ApiQuery({
    name: 'tail',
    required: false,
    type: Number,
    example: DEFAULT_TAIL,
  })
  async streamLogs(
    @Param('id', ParseIntPipe) id: number,
    @Query('tail', new DefaultValuePipe(DEFAULT_TAIL), ParseIntPipe)
    tail: number,
  ): Promise<Observable<MessageEvent>> {
    const app = await this.apps.findOne(id);
    const lines = await this.infra.streamLogs(app.name, clampTail(tail));
    return lines.pipe(map((line) => ({ data: line })));
  }
}

function clampTail(tail: number): number {
  return Math.min(Math.max(tail, 1), MAX_TAIL);
}
