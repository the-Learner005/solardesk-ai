import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import type { ActiveMembership, AuthUser } from '../auth/auth.types.js';
import { CurrentMembership, CurrentUser } from '../auth/decorators.js';
import { CreateOrganizationDto } from './dto/organization.dto.js';
import { OrganizationAccessGuard } from './organization-access.guard.js';
import { OrganizationsService } from './organizations.service.js';

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrganizationDto) {
    return this.organizations.create(user.id, dto);
  }

  @Get(':orgId')
  @UseGuards(OrganizationAccessGuard)
  async findOne(@CurrentMembership() membership: ActiveMembership) {
    const organization = await this.organizations.findOne(
      membership.organizationId,
    );
    return { ...organization, role: membership.role };
  }
}
