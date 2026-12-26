import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ActiveMembership } from '../auth/auth.types.js';
import { editConflict } from '../common/edit-conflict.js';
import { PAGE_SIZE, pageArgs, searchText } from '../common/pagination.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  ProjectStatus,
  QuotationStatus,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  ChangeStatusDto,
  CreateQuotationDto,
  QuotationDatesDto,
  QuotationItemDto,
  QuotationListQueryDto,
  UpdateQuotationDto,
} from './quotation.dto.js';
import { calculateTotals } from './totals.js';

type Tx = Prisma.TransactionClient;

const LIST_FIELDS = {
  id: true,
  number: true,
  reference: true,
  status: true,
  issueDate: true,
  validUntil: true,
  customerName: true,
  total: true,
  project: { select: { id: true, name: true } },
} as const;

const DETAIL_FIELDS = {
  ...LIST_FIELDS,
  customerPhone: true,
  customerEmail: true,
  customerAddress: true,
  notes: true,
  terms: true,
  subtotal: true,
  discount: true,
  taxPercent: true,
  taxAmount: true,
  sentAt: true,
  decidedAt: true,
  version: true,
  createdAt: true,
  project: {
    select: {
      id: true,
      name: true,
      systemSizeKw: true,
      customer: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { user: { select: { name: true } } } },
  items: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      productId: true,
      position: true,
      code: true,
      description: true,
      memo: true,
      unit: true,
      quantity: true,
      unitPrice: true,
      lineTotal: true,
    },
  },
} as const;

/** Which status a quotation must have now, before it can become the new one. */
const ALLOWED_FROM: Record<ChangeStatusDto['status'], QuotationStatus[]> = {
  SENT: ['DRAFT', 'ACCEPTED', 'REJECTED'], // from the last two: undo a decision
  ACCEPTED: ['SENT'],
  REJECTED: ['SENT'],
};

@Injectable()
export class QuotationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    organizationId: string,
    { search, page, status, projectId }: QuotationListQueryDto,
  ) {
    const where: Prisma.QuotationWhereInput = {
      organizationId,
      status,
      projectId,
    };
    if (search) {
      const contains = searchText(search);
      where.OR = [
        { customerName: { contains, mode: 'insensitive' } },
        { project: { name: { contains, mode: 'insensitive' } } },
        { reference: { contains, mode: 'insensitive' } },
      ];
      // "12" and "0012" find number 12, whatever the company's prefix.
      const number = /^0*(\d{1,9})$/.exec(search)?.[1];
      if (number) where.OR.push({ number: Number(number) });
    }
    const [rows, total] = await Promise.all([
      this.prisma.quotation.findMany({
        where,
        orderBy: { number: 'desc' },
        select: LIST_FIELDS,
        ...pageArgs(page),
      }),
      this.prisma.quotation.count({ where }),
    ]);
    return { items: rows.map(withDays), total, page, pageSize: PAGE_SIZE };
  }

  async findOne(organizationId: string, id: string) {
    const quotation = await this.prisma.quotation.findFirst({
      where: { id, organizationId },
      select: DETAIL_FIELDS,
    });
    if (!quotation) throw new NotFoundException('Quotation not found');
    return withDays(quotation);
  }

  async create(membership: ActiveMembership, dto: CreateQuotationDto) {
    const { organizationId } = membership;
    const id = await this.prisma
      .$transaction(async (tx) => {
        const customer = await this.customerOf(
          tx,
          organizationId,
          dto.projectId,
        );
        const { header, items } = await this.prepare(tx, organizationId, dto);
        const { id } = await tx.quotation.create({
          data: {
            ...header,
            ...customer,
            organizationId,
            projectId: dto.projectId,
            ...(await this.nextNumber(tx, organizationId)),
            createdById: membership.id,
            updatedById: membership.id,
          },
          select: { id: true },
        });
        await this.saveItems(tx, organizationId, id, items);
        return id;
      })
      .catch((error: unknown) => {
        // Only possible after the number format was changed to one that
        // prints an old number again.
        throw isUniqueViolation(error)
          ? new ConflictException(
              'This quotation number is already used. Change the number format or the next number on the Company page.',
            )
          : error;
      });
    return this.findOne(organizationId, id);
  }

  /** Only drafts. The version check stops two people overwriting each other. */
  async update(
    membership: ActiveMembership,
    id: string,
    dto: UpdateQuotationDto,
  ) {
    const { organizationId } = membership;
    const { project } = await this.findOne(organizationId, id);
    await this.prisma.$transaction(async (tx) => {
      const customer = await this.customerOf(tx, organizationId, project.id);
      const { header, items } = await this.prepare(tx, organizationId, dto);
      const { count } = await tx.quotation.updateMany({
        where: { id, organizationId, status: 'DRAFT', version: dto.version },
        data: {
          ...header,
          ...customer,
          updatedById: membership.id,
          version: { increment: 1 },
        },
      });
      if (count === 0) {
        throw await this.whyNotSaved(tx, organizationId, id, ['DRAFT']);
      }
      await tx.quotationItem.deleteMany({
        where: { quotationId: id, organizationId },
      });
      await this.saveItems(tx, organizationId, id, items);
    });
    return this.findOne(organizationId, id);
  }

  /** Changes the status, and moves the project along with it. */
  async changeStatus(
    membership: ActiveMembership,
    id: string,
    { status, version }: ChangeStatusDto,
  ) {
    const { organizationId } = membership;
    const current = await this.findOne(organizationId, id);
    const projectId = current.project.id;
    await this.prisma.$transaction(async (tx) => {
      const from = ALLOWED_FROM[status];
      const firstSend = current.status === 'DRAFT' && status === 'SENT';
      const { count } = await tx.quotation.updateMany({
        // The exact status we read: the steps below depend on it.
        where: {
          id,
          organizationId,
          version,
          AND: [{ status: { in: from } }, { status: current.status }],
        },
        data: {
          status,
          // The last moment the customer's details are copied.
          ...(firstSend
            ? {
                ...(await this.customerOf(tx, organizationId, projectId)),
                sentAt: new Date(),
              }
            : {}),
          decidedAt: status === 'SENT' ? null : new Date(),
          updatedById: membership.id,
          version: { increment: 1 },
        },
      });
      if (count === 0) {
        throw await this.whyNotSaved(tx, organizationId, id, from);
      }

      if (firstSend) {
        await this.moveProject(
          tx,
          organizationId,
          projectId,
          ['NEW'],
          'QUOTED',
        );
      } else if (status === 'ACCEPTED') {
        await this.moveProject(
          tx,
          organizationId,
          projectId,
          ['NEW', 'QUOTED', 'LOST'],
          'WON',
        );
      } else if (current.status === 'ACCEPTED') {
        const stillWon = await tx.quotation.count({
          where: { organizationId, projectId, status: 'ACCEPTED' },
        });
        if (stillWon === 0) {
          await this.moveProject(
            tx,
            organizationId,
            projectId,
            ['WON'],
            'QUOTED',
          );
        }
      }
    });
    return this.findOne(organizationId, id);
  }

  /** A new draft with the same lines: how a sent quotation is revised. */
  async copy(
    membership: ActiveMembership,
    id: string,
    dates: QuotationDatesDto,
  ) {
    const source = await this.findOne(membership.organizationId, id);
    return this.create(membership, {
      issueDate: dates.issueDate,
      validUntil: dates.validUntil,
      projectId: source.project.id,
      discount: source.discount.toString(),
      taxPercent: source.taxPercent.toString(),
      notes: source.notes,
      terms: source.terms,
      items: source.items.map((item) => ({
        productId: item.productId,
        description: item.description,
        memo: item.memo,
        unit: item.unit,
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString(),
      })),
    });
  }

  /** Drafts only: anything a customer has received is kept for good. */
  async remove(organizationId: string, id: string) {
    const { count } = await this.prisma.quotation.deleteMany({
      where: { id, organizationId, status: 'DRAFT' },
    });
    if (count === 0) {
      await this.findOne(organizationId, id); // 404 when it does not exist
      throw new ConflictException('Only a draft can be deleted.');
    }
    return { deleted: true };
  }

  /** Checks the input and works out every amount. The browser's totals are never used. */
  private async prepare(
    tx: Tx,
    organizationId: string,
    dto: CreateQuotationDto | UpdateQuotationDto,
  ) {
    if (dto.validUntil < dto.issueDate) {
      throw new BadRequestException(
        '"Valid until" cannot be before the quotation date',
      );
    }
    const { lineTotals, ...amounts } = calculateTotals(
      dto.items,
      dto.discount,
      dto.taxPercent,
    );
    if (amounts.discount.gt(amounts.subtotal)) {
      throw new BadRequestException(
        'The discount cannot be more than the subtotal',
      );
    }
    const codes = await this.productCodes(tx, organizationId, dto.items);
    return {
      header: {
        ...amounts,
        issueDate: new Date(dto.issueDate),
        validUntil: new Date(dto.validUntil),
        notes: dto.notes ?? null,
        terms: dto.terms ?? null,
      },
      items: dto.items.map((item, index) => ({
        productId: item.productId ?? null,
        code: item.productId ? codes.get(item.productId) : null,
        description: item.description,
        memo: item.memo ?? null,
        unit: item.unit,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: lineTotals[index],
        position: index + 1,
      })),
    };
  }

  /** Product id -> code, only for this organization's products. */
  private async productCodes(
    tx: Tx,
    organizationId: string,
    items: QuotationItemDto[],
  ): Promise<Map<string, string>> {
    const ids = [
      ...new Set(
        items.flatMap((item) => (item.productId ? [item.productId] : [])),
      ),
    ];
    if (ids.length === 0) return new Map();
    const products = await tx.product.findMany({
      where: { organizationId, id: { in: ids } },
      select: { id: true, code: true },
    });
    if (products.length !== ids.length) {
      throw new BadRequestException(
        'A product on this quotation was not found',
      );
    }
    return new Map(products.map((product) => [product.id, product.code]));
  }

  private saveItems(
    tx: Tx,
    organizationId: string,
    quotationId: string,
    items: Omit<
      Prisma.QuotationItemCreateManyInput,
      'organizationId' | 'quotationId'
    >[],
  ) {
    return tx.quotationItem.createMany({
      data: items.map((item) => ({ ...item, organizationId, quotationId })),
    });
  }

  /** The customer's details as they are now, to copy onto the quotation. */
  private async customerOf(tx: Tx, organizationId: string, projectId: string) {
    const project = await tx.project.findFirst({
      where: { id: projectId, organizationId },
      select: { customer: true },
    });
    if (!project) throw new BadRequestException('Project not found');
    const { name, phone, email, address, city } = project.customer;
    return {
      customerName: name,
      customerPhone: phone,
      customerEmail: email,
      customerAddress: [address, city].filter(Boolean).join(', ') || null,
    };
  }

  /**
   * One UPDATE that adds 1 and returns the result. PostgreSQL makes a second
   * person wait for the first, so a number is never used twice. The printed
   * form ("QO-002640") follows the company's format at this moment.
   */
  private async nextNumber(tx: Tx, organizationId: string) {
    const company = await tx.organization.update({
      where: { id: organizationId },
      data: { lastQuotationNumber: { increment: 1 } },
      select: {
        lastQuotationNumber: true,
        quotationPrefix: true,
        quotationDigits: true,
      },
    });
    const number = company.lastQuotationNumber;
    return {
      number,
      reference: formatReference(number, company),
    };
  }

  private async moveProject(
    tx: Tx,
    organizationId: string,
    id: string,
    from: ProjectStatus[],
    to: ProjectStatus,
  ) {
    await tx.project.updateMany({
      where: { id, organizationId, status: { in: from } },
      data: { status: to, version: { increment: 1 } },
    });
  }

  private async whyNotSaved(
    tx: Tx,
    organizationId: string,
    id: string,
    allowed: QuotationStatus[],
  ) {
    const now = await tx.quotation.findFirst({
      where: { id, organizationId },
      select: { status: true },
    });
    if (!now) return new NotFoundException('Quotation not found');
    return allowed.includes(now.status)
      ? editConflict('quotation')
      : new ConflictException(
          `This quotation is already ${now.status.toLowerCase()}, so this is not possible.`,
        );
  }
}

/** 2640 -> "QO-002640" with prefix "QO-" and 6 digits. */
export function formatReference(
  number: number,
  format: { quotationPrefix: string; quotationDigits: number },
): string {
  return (
    format.quotationPrefix +
    String(number).padStart(format.quotationDigits, '0')
  );
}

/** Dates without a time: "2026-12-21". */
function withDays<T extends { issueDate: Date; validUntil: Date }>(row: T) {
  return {
    ...row,
    issueDate: row.issueDate.toISOString().slice(0, 10),
    validUntil: row.validUntil.toISOString().slice(0, 10),
  };
}
