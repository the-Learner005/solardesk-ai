import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateOrganizationDto } from './dto/organization.dto.js';

const ORGANIZATION_FIELDS = {
  id: true,
  name: true,
  phone: true,
  email: true,
  address: true,
  city: true,
  createdAt: true,
} as const;

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** A logged-in user creates another company and becomes its SUPER_ADMIN. */
  async create(userId: string, dto: CreateOrganizationDto) {
    // One nested write: Prisma saves both rows in a single transaction.
    const organization = await this.prisma.organization.create({
      data: {
        name: dto.name,
        city: dto.city,
        address: dto.address,
        members: { create: { userId, role: 'SUPER_ADMIN' } },
      },
      select: ORGANIZATION_FIELDS,
    });
    return { ...organization, role: 'SUPER_ADMIN' as const };
  }

  findOne(organizationId: string) {
    return this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: ORGANIZATION_FIELDS,
    });
  }
}
