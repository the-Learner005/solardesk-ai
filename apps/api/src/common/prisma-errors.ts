import { Prisma } from '../generated/prisma/client.js';

/** True when a write failed because a UNIQUE constraint was violated. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
