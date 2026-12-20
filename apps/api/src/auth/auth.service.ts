import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { passwordResetEmail, verificationCodeEmail } from './auth-emails.js';
import { AuthTokensService, MAX_CODE_ATTEMPTS } from './auth-tokens.service.js';
import type { TokenPayload } from './auth.types.js';
import type {
  ChangePasswordDto,
  EmailDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
  VerifyEmailDto,
} from './dto/auth.dto.js';
import { PasswordService } from './password.service.js';

// The only user fields ever sent to the browser. Never the password hash.
const PUBLIC_USER = {
  id: true,
  name: true,
  email: true,
  mustChangePassword: true,
} as const;

// Same answer whether or not the email has an account (no user enumeration).
const EMAIL_SENT_IF_ACCOUNT = { ok: true } as const;

@Injectable()
export class AuthService {
  private readonly webAppUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
    private readonly tokens: AuthTokensService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.webAppUrl = config.getOrThrow<string>('WEB_APP_URL');
  }

  /**
   * A new company signs up: creates the user, the organization and a
   * SUPER_ADMIN membership together. The account stays locked until the
   * user enters the 6-digit code we email them.
   */
  async signup(dto: SignupDto) {
    const passwordHash = await this.passwords.hash(dto.password);

    let user: { id: string; name: string; email: string };
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: { name: dto.name, email: dto.email, passwordHash },
          select: { id: true, name: true, email: true },
        });
        await tx.organization.create({
          data: {
            name: dto.organizationName,
            members: { create: { userId: created.id, role: 'SUPER_ADMIN' } },
          },
        });
        return created;
      });
    } catch (error) {
      // Also catches two sign-ups with the same email at the same moment:
      // the database's UNIQUE rule lets only one through.
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'An account with this email already exists. Log in and add the company from your account.',
        );
      }
      throw error;
    }

    await this.sendVerificationCode(user);
    return { email: user.email, verificationRequired: true as const };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        ...PUBLIC_USER,
        tokenVersion: true,
        passwordHash: true,
        emailVerifiedAt: true,
      },
    });

    const passwordOk = user
      ? await this.passwords.verify(user.passwordHash, dto.password)
      : await this.passwords.verifyAgainstDummy(dto.password);

    // Same message for "no such email" and "wrong password".
    if (!user || !passwordOk) {
      throw new UnauthorizedException('Email or password is incorrect');
    }

    // Checked only after the right password, so it reveals nothing to a
    // stranger. A fresh code goes out (at most once a minute).
    if (!user.emailVerifiedAt) {
      await this.sendVerificationCode(user);
      throw new ForbiddenException({
        statusCode: 403,
        error: 'EMAIL_NOT_VERIFIED',
        message: `Please verify your email. We sent a 6-digit code to ${user.email}.`,
      });
    }

    const {
      passwordHash: _hash,
      emailVerifiedAt: _verified,
      ...publicUser
    } = user;
    return this.session(publicUser);
  }

  /**
   * Checks the 6-digit code from the sign-up email. If it is right, the
   * account is unlocked and the user is logged in.
   */
  async verifyEmail(dto: VerifyEmailDto) {
    // One message for every failure, so it reveals nothing about the account.
    const invalid = new BadRequestException(
      'The code is incorrect or has expired. Check the email or ask for a new code.',
    );

    // 1. Find the user. Unknown email or already verified: nothing to do.
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, emailVerifiedAt: true },
    });
    if (!user || user.emailVerifiedAt) {
      throw invalid;
    }

    // 2. Their newest code that is still usable.
    const token = await this.prisma.authToken.findFirst({
      where: {
        userId: user.id,
        purpose: 'VERIFY_EMAIL',
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, tokenHash: true },
    });
    if (!token) {
      throw invalid;
    }

    // 3. Count this attempt BEFORE checking the code, in one atomic UPDATE.
    // Even 100 guesses sent at the same moment get at most 5 tries in total.
    const counted = await this.prisma.authToken.updateMany({
      where: { id: token.id, attempts: { lt: MAX_CODE_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (counted.count === 0) {
      throw new BadRequestException(
        'Too many wrong codes. Ask for a new code.',
      );
    }

    // 4. Compare the code with the stored hash.
    if (!this.tokens.matches('VERIFY_EMAIL', dto.code, token.tokenHash)) {
      throw invalid;
    }

    // 5. Use the code and unlock the account together. "usedAt: null" in the
    // WHERE makes the code single-use, even for two requests at once.
    const verified = await this.prisma.$transaction(async (tx) => {
      const used = await tx.authToken.updateMany({
        where: { id: token.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (used.count === 0) {
        return null;
      }
      return tx.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
        select: { ...PUBLIC_USER, tokenVersion: true },
      });
    });
    if (!verified) {
      throw invalid;
    }

    // 6. Logged in.
    return this.session(verified);
  }

  /** Sends a new sign-up code. Same answer whether or not the email has an account. */
  async resendVerificationCode(dto: EmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, name: true, email: true, emailVerifiedAt: true },
    });
    if (user && !user.emailVerifiedAt) {
      await this.sendVerificationCode(user);
    }
    return EMAIL_SENT_IF_ACCOUNT;
  }

  /** Emails a reset link. Same answer whether or not the email has an account. */
  async forgotPassword(dto: EmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, name: true, email: true },
    });
    if (user) {
      const issued = await this.tokens.issue(user.id, 'RESET_PASSWORD');
      if (issued) {
        // After the '#', so browsers never send the secret to any server:
        // it cannot end up in access logs.
        const link = `${this.webAppUrl}/reset-password#token=${issued.secret}`;
        this.mail.sendInBackground(
          passwordResetEmail(user.email, user.name, link, issued.minutesValid),
        );
      }
    }
    return EMAIL_SENT_IF_ACCOUNT;
  }

  /**
   * Sets a new password from a reset link and logs the user in. The link
   * works once. Every other device is logged out. Opening the link also
   * proves the user owns the email, so a locked account is unlocked.
   */
  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.tokens.hash('RESET_PASSWORD', dto.token);
    // Hashing is slow on purpose, so do it before the transaction starts.
    const passwordHash = await this.passwords.hash(dto.newPassword);
    const now = new Date();

    const user = await this.prisma.$transaction(async (tx) => {
      const token = await tx.authToken.findFirst({
        where: {
          tokenHash,
          purpose: 'RESET_PASSWORD',
          usedAt: null,
          expiresAt: { gt: now },
        },
        select: { id: true, userId: true },
      });
      if (!token) {
        return null;
      }

      // Single use, even for two requests at once.
      const used = await tx.authToken.updateMany({
        where: { id: token.id, usedAt: null },
        data: { usedAt: now },
      });
      if (used.count === 0) {
        return null;
      }

      await tx.user.updateMany({
        where: { id: token.userId, emailVerifiedAt: null },
        data: { emailVerifiedAt: now },
      });
      // Raising tokenVersion logs out every device using an old token.
      return tx.user.update({
        where: { id: token.userId },
        data: {
          passwordHash,
          mustChangePassword: false,
          tokenVersion: { increment: 1 },
        },
        select: { ...PUBLIC_USER, tokenVersion: true },
      });
    });

    if (!user) {
      throw new BadRequestException(
        'This reset link is invalid, already used or expired. Ask for a new one.',
      );
    }
    return this.session(user);
  }

  /** The logged-in user and the companies they can open. */
  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: PUBLIC_USER,
    });
    return { user, organizations: await this.organizationsOf(userId) };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const current = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (
      !(await this.passwords.verify(current.passwordHash, dto.currentPassword))
    ) {
      throw new BadRequestException('Current password is incorrect');
    }

    // Raising tokenVersion logs out every other device using an old token.
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await this.passwords.hash(dto.newPassword),
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
      },
      select: { ...PUBLIC_USER, tokenVersion: true },
    });
    return this.session(user);
  }

  /** Active memberships, with the company name, in one query. */
  organizationsOf(userId: string) {
    return this.prisma.organizationMember
      .findMany({
        where: { userId, status: 'ACTIVE' },
        orderBy: { createdAt: 'asc' },
        select: {
          role: true,
          organization: { select: { id: true, name: true } },
        },
      })
      .then((rows) =>
        rows.map((row) => ({ ...row.organization, role: row.role })),
      );
  }

  /** Emails a new code, unless one was sent less than a minute ago. */
  private async sendVerificationCode(user: {
    id: string;
    name: string;
    email: string;
  }) {
    const issued = await this.tokens.issue(user.id, 'VERIFY_EMAIL');
    if (issued) {
      this.mail.sendInBackground(
        verificationCodeEmail(
          user.email,
          user.name,
          issued.secret,
          issued.minutesValid,
        ),
      );
    }
  }

  private async session(user: {
    id: string;
    name: string;
    email: string;
    mustChangePassword: boolean;
    tokenVersion: number;
  }) {
    const payload: TokenPayload = { sub: user.id, tv: user.tokenVersion };
    const { tokenVersion: _tv, ...publicUser } = user;
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: publicUser,
      organizations: await this.organizationsOf(user.id),
    };
  }
}
