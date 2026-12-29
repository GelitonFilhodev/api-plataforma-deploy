import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type {
  GitHubPushPayload,
  WebhookHandlingResult,
} from './interfaces/github-push-payload.interface.js';
import { WebhooksService } from './webhooks.service.js';

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('github')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recebe eventos push/ping do GitHub validados por HMAC SHA-256',
  })
  @ApiHeader({ name: 'X-GitHub-Event', required: true })
  @ApiHeader({ name: 'X-Hub-Signature-256', required: true })
  @ApiHeader({ name: 'X-GitHub-Delivery', required: false })
  handleGitHubWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-github-event') event: string | undefined,
    @Headers('x-hub-signature-256') signature: string | undefined,
    @Headers('x-github-delivery') deliveryId: string | undefined,
  ): Promise<WebhookHandlingResult> {
    this.webhooksService.verifyGitHubSignature(req.rawBody, signature);

    return this.webhooksService.handleGitHubEvent(
      event,
      deliveryId,
      req.body as GitHubPushPayload,
    );
  }
}