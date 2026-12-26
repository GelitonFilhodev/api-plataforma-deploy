import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../../users/enums/user-role.enum.js';
import { ROLES_KEY } from '../../decorators/roles/roles.decorator.js';
import type { AuthenticatedUser} from '../../strategies/jwt.strategy/jwt.strategy.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles =
      this.reflector.getAllAndOverride<UserRole[]>(
        ROLES_KEY,
        [
          context.getHandler(),
          context.getClass(),
        ],
      );

    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();

    if (!requiredRoles?.length || !request.user) {
      return false;
    }

    return requiredRoles.includes(request.user.role);
  }
}