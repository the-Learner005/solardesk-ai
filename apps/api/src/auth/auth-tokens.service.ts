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
export const RESET_LINK_MINUTES = 30;
export const MAX_CODE_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60_000;

const MINUTES_VALID: Record<AuthTokenPurpose, number> = {
  VERIFY_EMAIL: VERIFY_CODE_MINUTES,
  RESET_PASSWORD: RESET_LINK_MINUTES,
};

/**
 * Creates and checks the secrets we email: 6-digit sign-up codes and
 * password-reset link tokens.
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
   * Creates a new secret for the user and cancels their older unused ones of
   * the same kind. Returns null when one was sent less than a minute ago,
   * so nobody can flood a person's inbox.
   */
  async issue(
    userId: string,
    purpose: AuthTokenPurpose,
  ): Promise<{ secret: string; minutesValid: number } | null> {
    const secret =
      purpose === 'VERIFY_EMAIL'
        ? randomInt(0, 1_000_000).toString().padStart(6, '0')
        : randomBytes(32).toString('base64url');
    const now = new Date();

    const issued = await this.prisma.$transaction(async (tx) => {
      // Lock this user's row until the transaction ends: two requests at the
      // same moment take turns, so the cooldown check below cannot be skipped.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;

      const latest = await tx.authToken.findFirst({
        where: { userId, purpose },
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
        where: { userId, purpose, usedAt: null },
        data: { usedAt: now },
      });
      await tx.authToken.create({
        data: {
          userId,
          purpose,
          tokenHash: this.hash(purpose, secret),
          expiresAt: new Date(now.getTime() + MINUTES_VALID[purpose] * 60_000),
          // Same clock as the cooldown check above.
          createdAt: now,
        },
      });
      return true;
    });

    return issued ? { secret, minutesValid: MINUTES_VALID[purpose] } : null;
  }
}
