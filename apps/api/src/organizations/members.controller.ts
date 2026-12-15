import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import type { ActiveMembership } from '../auth/auth.types.js';
import { CurrentMembership, Roles } from '../auth/decorators.js';
import { AddMemberDto } from './dto/organization.dto.js';
import { MembersService } from './members.service.js';
import { OrganizationAccessGuard } from './organization-access.guard.js';

@Controller('organizations/:orgId/members')
@UseGuards(OrganizationAccessGuard)
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN')
  list(@CurrentMembership() membership: ActiveMembership) {
    return this.members.list(membership.organizationId);
  }

  @Post()
  @Roles('SUPER_ADMIN')
  add(
    @CurrentMembership() membership: ActiveMembership,
    @Body() dto: AddMemberDto,
  ) {
    return this.members.add(membership.organizationId, dto);
  }
}
