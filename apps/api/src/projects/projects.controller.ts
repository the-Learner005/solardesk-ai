import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { ActiveMembership } from '../auth/auth.types.js';
import { CurrentMembership, Roles } from '../auth/decorators.js';
import { STAFF } from '../common/roles.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import {
  CreateProjectDto,
  ProjectListQueryDto,
  UpdateProjectDto,
} from './project.dto.js';
import { ProjectsService } from './projects.service.js';

@Controller('organizations/:orgId/projects')
@UseGuards(OrganizationAccessGuard)
@Roles(...STAFF)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query() query: ProjectListQueryDto,
  ) {
    return this.projects.list(membership.organizationId, query);
  }

  @Get(':id')
  findOne(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.projects.findOne(membership.organizationId, id);
  }

  @Post()
  create(
    @CurrentMembership() membership: ActiveMembership,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projects.create(membership, dto);
  }

  @Put(':id')
  update(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(membership.organizationId, id, dto);
  }
}
