import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { MemberRole } from '../generated/prisma/enums.js';
import type {
  ActiveMembership,
  AuthenticatedRequest,
  AuthUser,
} from './auth.types.js';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** The route works without logging in (sign-up, login, health). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Only these roles, in the organization from the URL, may use the route. */
export const Roles = (...roles: MemberRole[]) => SetMetadata(ROLES_KEY, roles);

/** The logged-in user. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const user = ctx.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) {
      throw new Error('CurrentUser used on a route without JwtAuthGuard');
    }
    return user;
  },
);

/** The logged-in user's membership in the organization from the URL. */
export const CurrentMembership = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ActiveMembership => {
    const membership = ctx
      .switchToHttp()
      .getRequest<AuthenticatedRequest>().membership;
    if (!membership) {
      throw new Error(
        'CurrentMembership used on a route without OrganizationAccessGuard',
      );
    }
    return membership;
  },
);
