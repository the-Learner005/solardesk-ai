import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import type { AuthTokenPurpose } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** How long each secret works, and how often a new one may be sent. */
export const VERIFY_CODE_MINUTES = 15;
export const VERIFY_LINK_HOURS = 24;
export const RESET_LINK_MINUTES = 30;
export const MAX_CODE_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60_000;

const MINUTES_VALID: Record<AuthTokenPurpose, number> = {
  VERIFY_EMAIL: VERIFY_CODE_MINUTES,
  // Far too long to guess, so it can live longer than the 6-digit code.
  VERIFY_EMAIL_LINK: VERIFY_LINK_HOURS * 60,
  RESET_PASSWORD: RESET_LINK_MINUTES,
};

/**
 * Creates and checks the secrets we email: 6-digit sign-up codes,
 * and the tokens in confirm-email and password-reset links.
 *
 * Only a keyed hash (HMAC-SHA256 with the server secret) is stored. A plain
 * SHA-256 of a 6-digit code could be reversed by trying all 1,000,000 codes;
 * without the server secret, a stolen database copy reveals nothing.
 */
@Injectable()
export class AuthTokensService {
  private readonly secret: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
  }

  hash(purpose: AuthTokenPurpose, value: string): string {
    return createHmac('sha256', this.secret)
      .update(`${purpose}:${value}`)
      .digest('hex');
  }

  /** Compares in constant time, so response timing reveals nothing. */
  matches(purpose: AuthTokenPurpose, value: string, storedHash: string) {
    const actual = Buffer.from(this.hash(purpose, value), 'hex');
    const expected = Buffer.from(storedHash, 'hex');
    return (
      actual.length === expected.length && timingSafeEqual(actual, expected)
    );
  }

  /**
   * Creates new secrets for one email, one per purpose. Returns null when the
   * last one went out less than a minute ago, so nobody can flood a person's
   * inbox.
   *
   * Older codes and reset links stop working. Older confirm links do not:
   * someone who comes back later may open any of the emails they received,
   * and once the account is confirmed all of them are refused.
   */
  async issue<P extends AuthTokenPurpose>(
    userId: string,
    ...purposes: P[]
  ): Promise<Record<P, string> | null> {
    const now = new Date();
    const secrets = Object.fromEntries(
      purposes.map((purpose) => [
        purpose,
        purpose === 'VERIFY_EMAIL'
          ? randomInt(0, 1_000_000).toString().padStart(6, '0')
          : randomBytes(32).toString('base64url'),
      ]),
    ) as Record<P, string>;

    const issued = await this.prisma.$transaction(async (tx) => {
      // Lock this user's row until the transaction ends: two requests at the
      // same moment take turns, so the cooldown check below cannot be skipped.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;

      const latest = await tx.authToken.findFirst({
        where: { userId, purpose: { in: purposes } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      if (
        latest &&
        now.getTime() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS
      ) {
        return false;
      }

      await tx.authToken.updateMany({
        where: {
          userId,
          purpose: { in: purposes, not: 'VERIFY_EMAIL_LINK' },
          usedAt: null,
        },
        data: { usedAt: now },
      });
      await tx.authToken.createMany({
        data: purposes.map((purpose) => ({
          userId,
          purpose,
          tokenHash: this.hash(purpose, secrets[purpose]),
          expiresAt: new Date(now.getTime() + MINUTES_VALID[purpose] * 60_000),
          // Same clock as the cooldown check above.
          createdAt: now,
        })),
      });
      return true;
    });

    return issued ? secrets : null;
  }
}
