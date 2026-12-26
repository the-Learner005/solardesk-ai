import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ActiveMembership } from '../auth/auth.types.js';
import { editConflict } from '../common/edit-conflict.js';
import { PAGE_SIZE, pageArgs, searchText } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateProjectDto,
  ProjectListQueryDto,
  UpdateProjectDto,
} from './project.dto.js';

const LIST_FIELDS = {
  id: true,
  name: true,
  systemSizeKw: true,
  status: true,
  createdAt: true,
  customer: { select: { id: true, name: true, city: true } },
} as const;

const DETAIL_FIELDS = {
  id: true,
  name: true,
  systemSizeKw: true,
  address: true,
  status: true,
  notes: true,
  version: true,
  createdAt: true,
  customer: {
    select: { id: true, name: true, phone: true, address: true, city: true },
  },
  createdBy: { select: { user: { select: { name: true } } } },
} as const;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    organizationId: string,
    { search, page, status, customerId }: ProjectListQueryDto,
  ) {
    const where: Prisma.ProjectWhereInput = {
      organizationId,
      status,
      customerId,
    };
    if (search) {
      const contains = searchText(search);
      where.OR = [
        { name: { contains, mode: 'insensitive' } },
        { customer: { name: { contains, mode: 'insensitive' } } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: LIST_FIELDS,
        ...pageArgs(page),
      }),
      this.prisma.project.count({ where }),
    ]);
    return { items, total, page, pageSize: PAGE_SIZE };
  }

  async findOne(organizationId: string, id: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, organizationId },
      select: DETAIL_FIELDS,
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async create(membership: ActiveMembership, dto: CreateProjectDto) {
    const { organizationId } = membership;
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, organizationId },
      select: { id: true },
    });
    if (!customer) throw new BadRequestException('Client not found');
    return this.prisma.project.create({
      data: {
        ...fields(dto),
        organizationId,
        customerId: customer.id,
        createdById: membership.id,
      },
      select: DETAIL_FIELDS,
    });
  }

  async update(organizationId: string, id: string, dto: UpdateProjectDto) {
    await this.findOne(organizationId, id);
    const { count } = await this.prisma.project.updateMany({
      where: { id, organizationId, version: dto.version },
      data: {
        ...fields(dto),
        status: dto.status,
        version: { increment: 1 },
      },
    });
    if (count === 0) throw editConflict('project');
    return this.findOne(organizationId, id);
  }
}

function fields(dto: CreateProjectDto | UpdateProjectDto) {
  return {
    name: dto.name,
    systemSizeKw: dto.systemSizeKw ?? null,
    address: dto.address ?? null,
    notes: dto.notes ?? null,
  };
}
