import { Controller, Get, UseGuards } from '@nestjs/common';
import type { ActiveMembership } from '../auth/auth.types.js';
import { CurrentMembership } from '../auth/decorators.js';
import { OrganizationAccessGuard } from './organization-access.guard.js';
import { OrganizationsService } from './organizations.service.js';

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get(':orgId')
  @UseGuards(OrganizationAccessGuard)
  async findOne(@CurrentMembership() membership: ActiveMembership) {
    const organization = await this.organizations.findOne(
      membership.organizationId,
    );
    return { ...organization, role: membership.role };
  }
}
