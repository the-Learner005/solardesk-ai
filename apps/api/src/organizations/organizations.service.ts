import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { businessConfig } from '../config/business.config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FileStorage } from '../storage/file-storage.js';
import type {
  ImageKind,
  UpdateOrganizationDto,
  UpdateQuotationDesignDto,
} from './dto/organization.dto.js';

const ORGANIZATION_FIELDS = {
  id: true,
  name: true,
  phone: true,
  phone2: true,
  email: true,
  website: true,
  address: true,
  city: true,
  branchAddress: true,
  quotationTerms: true,
  quotationPrefix: true,
  quotationDigits: true,
  quotationValidDays: true,
  lastQuotationNumber: true,
  quotationTheme: true,
  themePrimary: true,
  themeSecondary: true,
  showCoverPage: true,
  logoKey: true,
  coverImageKey: true,
  stampKey: true,
  createdAt: true,
} as const;

/** Which column keeps which image. */
const IMAGE_COLUMN = {
  logo: 'logoKey',
  cover: 'coverImageKey',
  stamp: 'stampKey',
} as const satisfies Record<ImageKind, string>;

/** The first bytes of each accepted image type. The file name is not trusted. */
const IMAGE_TYPES = [
  {
    ext: 'png',
    type: 'image/png',
    is: (b: Buffer) => b.subarray(0, 4).toString('hex') === '89504e47',
  },
  {
    ext: 'jpg',
    type: 'image/jpeg',
    is: (b: Buffer) => b.subarray(0, 3).toString('hex') === 'ffd8ff',
  },
  {
    ext: 'webp',
    type: 'image/webp',
    is: (b: Buffer) =>
      b.subarray(0, 4).toString('latin1') === 'RIFF' &&
      b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
];

export function imageTypeOfKey(key: string): string {
  const ext = key.split('.').pop();
  return (
    IMAGE_TYPES.find((t) => t.ext === ext)?.type ?? 'application/octet-stream'
  );
}

type Row = Awaited<ReturnType<OrganizationsService['row']>>;

/**
 * What the web app gets. Storage keys stay private; it gets a "version" of
 * each image instead (changes when a new one is uploaded), or null.
 */
function present({
  logoKey,
  coverImageKey,
  stampKey,
  lastQuotationNumber,
  ...rest
}: Row) {
  const version = (key: string | null) =>
    key ? (key.split('/').pop()?.split('.')[0] ?? null) : null;
  return {
    ...rest,
    nextQuotationNumber: lastQuotationNumber + 1,
    images: {
      logo: version(logoKey),
      cover: version(coverImageKey),
      stamp: version(stampKey),
    },
  };
}

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorage,
  ) {}

  private row(organizationId: string) {
    return this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: ORGANIZATION_FIELDS,
    });
  }

  async findOne(organizationId: string) {
    return present(await this.row(organizationId));
  }

  async update(organizationId: string, dto: UpdateOrganizationDto) {
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        name: dto.name,
        phone: dto.phone ?? null,
        phone2: dto.phone2 ?? null,
        email: dto.email ?? null,
        website: dto.website ?? null,
        address: dto.address,
        city: dto.city,
        branchAddress: dto.branchAddress ?? null,
        quotationTerms: dto.quotationTerms ?? null,
      },
    });
    return this.findOne(organizationId);
  }

  /** Theme, colours, cover page and quotation numbering. */
  async updateDesign(organizationId: string, dto: UpdateQuotationDesignDto) {
    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: {
          quotationTheme: dto.quotationTheme,
          themePrimary: dto.themePrimary ?? null,
          themeSecondary: dto.themeSecondary ?? null,
          showCoverPage: dto.showCoverPage,
          quotationPrefix: dto.quotationPrefix,
          quotationDigits: dto.quotationDigits,
          quotationValidDays: dto.quotationValidDays,
        },
      });
      // Numbers already given out are never given again, so the next number
      // can only go up. One conditional UPDATE: safe while others save quotations.
      const { count } = await tx.organization.updateMany({
        where: {
          id: organizationId,
          lastQuotationNumber: { lte: dto.nextQuotationNumber - 1 },
        },
        data: { lastQuotationNumber: dto.nextQuotationNumber - 1 },
      });
      if (count === 0) {
        const { lastQuotationNumber } = await tx.organization.findUniqueOrThrow(
          {
            where: { id: organizationId },
            select: { lastQuotationNumber: true },
          },
        );
        throw new ConflictException(
          `The next number must be at least ${lastQuotationNumber + 1}: lower numbers are already used.`,
        );
      }
    });
    return this.findOne(organizationId);
  }

  /** Checks the file is really an image, keeps it, and replaces the old one. */
  async saveImage(
    organizationId: string,
    kind: ImageKind,
    bytes: Buffer | undefined,
  ) {
    if (!bytes || bytes.length === 0) {
      throw new BadRequestException('Choose an image file');
    }
    if (bytes.length > businessConfig.images.maxBytes) {
      throw new BadRequestException('This image is too big. The limit is 2 MB');
    }
    const type = IMAGE_TYPES.find((t) => t.is(bytes));
    if (!type) {
      throw new BadRequestException('Use a PNG, JPG or WebP image');
    }
    const column = IMAGE_COLUMN[kind];
    const key = `organizations/${organizationId}/${kind}-${randomUUID()}.${type.ext}`;
    await this.storage.put(key, bytes, type.type);

    const before = await this.row(organizationId);
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: { [column]: key },
    });
    const old = before[column];
    if (old) await this.storage.delete(old).catch(() => undefined);
    return this.findOne(organizationId);
  }

  async removeImage(organizationId: string, kind: ImageKind) {
    const column = IMAGE_COLUMN[kind];
    const before = await this.row(organizationId);
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: { [column]: null },
    });
    const old = before[column];
    if (old) await this.storage.delete(old).catch(() => undefined);
    return this.findOne(organizationId);
  }

  /** The image's bytes and type, for the web app and the PDF. */
  async image(organizationId: string, kind: ImageKind) {
    const key = (await this.row(organizationId))[IMAGE_COLUMN[kind]];
    const bytes = key ? await this.storage.get(key) : null;
    if (!key || !bytes) throw new NotFoundException('No image yet');
    return { bytes, type: imageTypeOfKey(key) };
  }
}
