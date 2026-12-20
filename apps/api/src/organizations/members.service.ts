import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PasswordService } from '../auth/password.service.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AddMemberDto } from './dto/organization.dto.js';

// What one organization may see about its members. Nothing about the
// user's other organizations, and never the password hash.
const MEMBER_FIELDS = {
  id: true,
  role: true,
  status: true,
  createdAt: true,
  user: { select: { id: true, name: true, email: true } },
} as const;

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  list(organizationId: string) {
    return this.prisma.organizationMember.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
      select: MEMBER_FIELDS,
    });
  }

  /**
   * Adds a person to the organization.
   * - Email already has an account: link that account. Its name and password
   *   stay as they are; this organization cannot change them.
   * - New email: create the account with the temporary password; the user
   *   is asked to change it after logging in.
   */
  async add(organizationId: string, dto: AddMemberDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    try {
      if (existing) {
        const member = await this.prisma.organizationMember.create({
          data: { organizationId, userId: existing.id, role: dto.role },
          select: MEMBER_FIELDS,
        });
        return { member, linkedExistingAccount: true };
      }

      if (!dto.temporaryPassword) {
        throw new BadRequestException(
          'temporaryPassword is required when the email has no account yet',
        );
      }
      const passwordHash = await this.passwords.hash(dto.temporaryPassword);

      // Nested write: the user and the membership are saved together or not at all.
      const user = await this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email,
          passwordHash,
          mustChangePassword: true,
          memberships: { create: { organizationId, role: dto.role } },
        },
        select: {
          memberships: { where: { organizationId }, select: MEMBER_FIELDS },
        },
      });
      return { member: user.memberships[0], linkedExistingAccount: false };
    } catch (error) {
      if (isUniqueViolation(error)) {
        // Already a member, or the same email was added by someone else at
        // the same moment.
        throw new ConflictException(
          'This person is already a member, or was just added. Refresh and try again.',
        );
      }
      throw error;
    }
  }
}
