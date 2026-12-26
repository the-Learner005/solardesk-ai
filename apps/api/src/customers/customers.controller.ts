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
import { ListQueryDto } from '../common/pagination.js';
import { STAFF } from '../common/roles.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import { CreateCustomerDto, UpdateCustomerDto } from './customer.dto.js';
import { CustomersService } from './customers.service.js';

@Controller('organizations/:orgId/customers')
@UseGuards(OrganizationAccessGuard)
@Roles(...STAFF)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query() query: ListQueryDto,
  ) {
    return this.customers.list(membership.organizationId, query);
  }

  @Get(':id')
  findOne(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.customers.findOne(membership.organizationId, id);
  }

  @Post()
  create(
    @CurrentMembership() membership: ActiveMembership,
    @Body() dto: CreateCustomerDto,
  ) {
    return this.customers.create(membership, dto);
  }

  @Put(':id')
  update(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customers.update(membership.organizationId, id, dto);
  }
}
