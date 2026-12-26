import type { MemberRole } from '../generated/prisma/enums.js';

/** Everyone who works for the company. CLIENT logins see none of this yet. */
export const STAFF: MemberRole[] = ['SUPER_ADMIN', 'ADMIN', 'MEMBER'];

/** People who decide prices. */
export const MANAGERS: MemberRole[] = ['SUPER_ADMIN', 'ADMIN'];
