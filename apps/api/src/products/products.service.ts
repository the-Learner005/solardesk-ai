import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { editConflict } from '../common/edit-conflict.js';
import { PAGE_SIZE, pageArgs, searchText } from '../common/pagination.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateProductDto,
  ProductListQueryDto,
  UpdateProductDto,
} from './product.dto.js';

const PRODUCT_FIELDS = {
  id: true,
  code: true,
  name: true,
  description: true,
  category: true,
  unit: true,
  unitPrice: true,
  active: true,
  version: true,
} as const;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    organizationId: string,
    { search, page, category, includeHidden }: ProductListQueryDto,
  ) {
    const where: Prisma.ProductWhereInput = {
      organizationId,
      category,
      active: includeHidden ? undefined : true,
    };
    if (search) {
      const contains = searchText(search);
      where.OR = [
        { name: { contains, mode: 'insensitive' } },
        { code: { contains, mode: 'insensitive' } },
        { description: { contains, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: { code: 'asc' },
        select: PRODUCT_FIELDS,
        ...pageArgs(page),
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items, total, page, pageSize: PAGE_SIZE };
  }

  async create(organizationId: string, dto: CreateProductDto) {
    try {
      return await this.prisma.product.create({
        data: { ...fields(dto), organizationId },
        select: PRODUCT_FIELDS,
      });
    } catch (error) {
      throw codeTaken(error, dto.code);
    }
  }

  async update(organizationId: string, id: string, dto: UpdateProductDto) {
    const where = { id, organizationId };
    const exists = await this.prisma.product.count({ where });
    if (!exists) throw new NotFoundException('Product not found');
    try {
      const { count } = await this.prisma.product.updateMany({
        where: { ...where, version: dto.version },
        data: {
          ...fields(dto),
          active: dto.active,
          version: { increment: 1 },
        },
      });
      if (count === 0) throw editConflict('product');
    } catch (error) {
      throw codeTaken(error, dto.code);
    }
    return this.prisma.product.findFirstOrThrow({
      where,
      select: PRODUCT_FIELDS,
    });
  }
}

/** A friendly message when the code is already used; other errors unchanged. */
function codeTaken(error: unknown, code: string): unknown {
  return isUniqueViolation(error)
    ? new ConflictException(`Another product already has the code ${code}.`)
    : error;
}

function fields(dto: CreateProductDto) {
  return {
    code: dto.code,
    name: dto.name,
    description: dto.description ?? null,
    category: dto.category,
    unit: dto.unit,
    unitPrice: dto.unitPrice,
  };
}
