import { Injectable, NestInterceptor, ExecutionContext, CallHandler, HttpException } from '@nestjs/common';
import { catchError, mergeMap, from, throwError } from 'rxjs';
import { AuditService } from './audit.service.js';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy/jwt.strategy.js';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
      method: string;
      params: Record<string, string>;
    }>();

    const response = context
      .switchToHttp()
      .getResponse<{ statusCode: number }>();

    const user = request.user;

    if (!user) {
      return next.handle();
    }

    const controller = context.getClass().name;
    const handler = context.getHandler().name;
    const action = `${controller}.${handler}`;

    const record = async (
      statusCode: number,
      result?: unknown,
    ) => {
      const resultId =
        typeof result === 'object' &&
        result !== null &&
        'id' in result
          ? this.toId(result.id)
          : null;

      const appId =
        this.toId(request.params?.id) ??
        (controller === 'AppsController' &&
        request.method === 'POST'
          ? resultId
          : null);

      const envVarId =
        this.toId(request.params?.envId) ??
        (controller === 'EnvVarsController' &&
        request.method === 'POST'
          ? resultId
          : null);

      await this.auditService.record({
        actorId: user.id,
        actorRole: user.role,
        action,
        appId,
        envVarId,
        statusCode,
      });
    };

    return next.handle().pipe(
      mergeMap(async (result: unknown) => {
        await record(response.statusCode, result);
        return result;
      }),

      catchError((error: unknown) => {
        const statusCode =
          error instanceof HttpException
            ? error.getStatus()
            : 500;

        return from(record(statusCode)).pipe(
          mergeMap(() => throwError(() => error)),
        );
      }),
    );
  }

  private toId(value: unknown): number | null {
    const id =
      typeof value === 'string' && /^\d+$/.test(value)
        ? Number(value)
        : value;

    return typeof id === 'number' &&
      Number.isSafeInteger(id) &&
      id > 0 &&
      id <= 2147483647
      ? id
      : null;
  }
}