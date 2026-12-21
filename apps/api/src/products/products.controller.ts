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
import { MANAGERS, STAFF } from '../common/roles.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import {
  CreateProductDto,
  ProductListQueryDto,
  UpdateProductDto,
} from './product.dto.js';
import { ProductsService } from './products.service.js';

@Controller('organizations/:orgId/products')
@UseGuards(OrganizationAccessGuard)
@Roles(...STAFF)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query() query: ProductListQueryDto,
  ) {
    return this.products.list(membership.organizationId, query);
  }

  @Post()
  @Roles(...MANAGERS)
  create(
    @CurrentMembership() membership: ActiveMembership,
    @Body() dto: CreateProductDto,
  ) {
    return this.products.create(membership.organizationId, dto);
  }

  @Put(':id')
  @Roles(...MANAGERS)
  update(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(membership.organizationId, id, dto);
  }
}
