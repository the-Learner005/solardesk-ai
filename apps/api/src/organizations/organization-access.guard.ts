import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { ROLES_KEY } from '../auth/decorators.js';
import type { MemberRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * For every route with :orgId in the URL. Never trusts the orgId alone:
 * the logged-in user must have an ACTIVE membership in that organization,
 * and the role required by @Roles(), if any.
 */
@Injectable()
export class OrganizationAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const orgId = request.params.orgId;
    const userId = request.user?.id;

    // "Not found" (not "forbidden") for an organization the user is not in,
    // so nobody can find out which organization IDs exist.
    if (!userId || typeof orgId !== 'string' || !UUID.test(orgId)) {
      throw new NotFoundException('Organization not found');
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId: orgId, userId } },
      select: { id: true, organizationId: true, role: true, status: true },
    });
    if (!membership || membership.status !== 'ACTIVE') {
      throw new NotFoundException('Organization not found');
    }

    const roles = this.reflector.getAllAndOverride<MemberRole[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (roles && !roles.includes(membership.role)) {
      throw new ForbiddenException('You do not have permission to do this');
    }

    request.membership = {
      id: membership.id,
      organizationId: membership.organizationId,
      role: membership.role,
    };
    return true;
  }
}
