import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TokenPayload } from './auth.types.js';
import type { ChangePasswordDto, LoginDto, SignupDto } from './dto/auth.dto.js';
import { PasswordService } from './password.service.js';

// The only user fields ever sent to the browser. Never the password hash.
const PUBLIC_USER = {
  id: true,
  name: true,
  email: true,
  mustChangePassword: true,
} as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
  ) {}

  /** A new company signs up: creates the user, the organization and a SUPER_ADMIN membership together. */
  async signup(dto: SignupDto) {
    const passwordHash = await this.passwords.hash(dto.password);

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: { name: dto.name, email: dto.email, passwordHash },
          select: { ...PUBLIC_USER, tokenVersion: true },
        });
        await tx.organization.create({
          data: {
            name: dto.organizationName,
            members: { create: { userId: created.id, role: 'SUPER_ADMIN' } },
          },
        });
        return created;
      });
      return this.session(user);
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
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { ...PUBLIC_USER, tokenVersion: true, passwordHash: true },
    });

    const passwordOk = user
      ? await this.passwords.verify(user.passwordHash, dto.password)
      : await this.passwords.verifyAgainstDummy(dto.password);

    // Same message for "no such email" and "wrong password".
    if (!user || !passwordOk) {
      throw new UnauthorizedException('Email or password is incorrect');
    }

    const { passwordHash: _hash, ...publicUser } = user;
    return this.session(publicUser);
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
