import {
  Body,
  Controller,
  Delete,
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
  ChangeStatusDto,
  CreateQuotationDto,
  QuotationDatesDto,
  QuotationListQueryDto,
  UpdateQuotationDto,
} from './quotation.dto.js';
import { QuotationsService } from './quotations.service.js';

@Controller('organizations/:orgId/quotations')
@UseGuards(OrganizationAccessGuard)
@Roles(...STAFF)
export class QuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Get()
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query() query: QuotationListQueryDto,
  ) {
    return this.quotations.list(membership.organizationId, query);
  }

  @Get(':id')
  findOne(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.quotations.findOne(membership.organizationId, id);
  }

  @Post()
  create(
    @CurrentMembership() membership: ActiveMembership,
    @Body() dto: CreateQuotationDto,
  ) {
    return this.quotations.create(membership, dto);
  }

  @Put(':id')
  update(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQuotationDto,
  ) {
    return this.quotations.update(membership, id, dto);
  }

  @Put(':id/status')
  changeStatus(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.quotations.changeStatus(membership, id, dto);
  }

  @Post(':id/copy')
  copy(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuotationDatesDto,
  ) {
    return this.quotations.copy(membership, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.quotations.remove(membership.organizationId, id);
  }
}
