import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ActiveMembership } from '../auth/auth.types.js';
import { editConflict } from '../common/edit-conflict.js';
import {
  type ListQueryDto,
  PAGE_SIZE,
  pageArgs,
  searchText,
} from '../common/pagination.js';
import { normalizePhone } from '../common/phone.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateCustomerDto, UpdateCustomerDto } from './customer.dto.js';

const LIST_FIELDS = {
  id: true,
  name: true,
  phone: true,
  city: true,
  createdAt: true,
  _count: { select: { projects: true } },
} as const;

const DETAIL_FIELDS = {
  id: true,
  name: true,
  phone: true,
  email: true,
  address: true,
  city: true,
  notes: true,
  version: true,
  createdAt: true,
  createdBy: { select: { user: { select: { name: true } } } },
} as const;

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string, { search, page }: ListQueryDto) {
    const where: Prisma.CustomerWhereInput = { organizationId };
    if (search) {
      const contains = searchText(search);
      where.OR = [
        { name: { contains, mode: 'insensitive' } },
        { city: { contains, mode: 'insensitive' } },
      ];
      // "0300 12" must find +9230012...
      const phone = normalizePhone(search);
      if (/^\+?\d{3,}$/.test(phone)) {
        where.OR.push({ phone: { contains: phone } });
      }
    }
    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: LIST_FIELDS,
        ...pageArgs(page),
      }),
      this.prisma.customer.count({ where }),
    ]);
    return { items, total, page, pageSize: PAGE_SIZE };
  }

  async findOne(organizationId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, organizationId },
      select: DETAIL_FIELDS,
    });
    if (!customer) throw new NotFoundException('Client not found');
    return customer;
  }

  async create(membership: ActiveMembership, dto: CreateCustomerDto) {
    const { organizationId } = membership;
    await this.warnAboutSamePhone(organizationId, dto);
    return this.prisma.customer.create({
      data: { ...fields(dto), organizationId, createdById: membership.id },
      select: DETAIL_FIELDS,
    });
  }

  async update(organizationId: string, id: string, dto: UpdateCustomerDto) {
    const current = await this.findOne(organizationId, id);
    if (dto.phone !== current.phone) {
      await this.warnAboutSamePhone(organizationId, dto);
    }
    const { count } = await this.prisma.customer.updateMany({
      where: { id, organizationId, version: dto.version },
      data: { ...fields(dto), version: { increment: 1 } },
    });
    if (count === 0) throw editConflict('client');
    return this.findOne(organizationId, id);
  }

  /**
   * Families share numbers, so the same phone is allowed, but usually it
   * means the client is already saved. Ask the user first.
   */
  private async warnAboutSamePhone(
    organizationId: string,
    dto: CreateCustomerDto,
  ) {
    if (!dto.phone || dto.allowSamePhone) return;
    const other = await this.prisma.customer.findFirst({
      where: { organizationId, phone: dto.phone },
      select: { name: true },
    });
    if (other) {
      throw new ConflictException({
        statusCode: 409,
        error: 'SAME_PHONE',
        message: `${other.name} already has this phone number.`,
      });
    }
  }
}

function fields(dto: CreateCustomerDto) {
  return {
    name: dto.name,
    phone: dto.phone ?? null,
    email: dto.email ?? null,
    address: dto.address ?? null,
    city: dto.city ?? null,
    notes: dto.notes ?? null,
  };
}
