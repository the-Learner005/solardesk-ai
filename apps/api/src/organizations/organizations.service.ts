import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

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

  findOne(organizationId: string) {
    return this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: ORGANIZATION_FIELDS,
    });
  }
}
