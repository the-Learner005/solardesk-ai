import type { Request } from 'express';
import type { MemberRole } from '../generated/prisma/enums.js';

/** What is inside a login token. */
export interface TokenPayload {
  sub: string; // user id
  tv: number; // token version: must match users.token_version
}

/** The logged-in user, set by JwtAuthGuard. */
export interface AuthUser {
  id: string;
}

/** The user's membership in the organization from the URL, set by OrganizationAccessGuard. */
export interface ActiveMembership {
  id: string;
  organizationId: string;
  role: MemberRole;
}

export type AuthenticatedRequest = Request & {
  user?: AuthUser;
  membership?: ActiveMembership;
};
