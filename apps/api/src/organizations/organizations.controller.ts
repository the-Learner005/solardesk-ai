import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Put,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { ActiveMembership } from '../auth/auth.types.js';
import { CurrentMembership, Roles } from '../auth/decorators.js';
import { businessConfig } from '../config/business.config.js';
import { QUOTATION_THEMES } from '../config/quotation-themes.js';
import {
  IMAGE_KINDS,
  UpdateOrganizationDto,
  UpdateQuotationDesignDto,
  type ImageKind,
} from './dto/organization.dto.js';
import { OrganizationAccessGuard } from './organization-access.guard.js';
import { OrganizationsService } from './organizations.service.js';

/** The part of an uploaded file we use (Multer, in memory). */
interface UploadedImage {
  buffer: Buffer;
}

const ImageKindPipe = new ParseEnumPipe(
  Object.fromEntries(IMAGE_KINDS.map((kind) => [kind, kind])),
);

@Controller('organizations')
@UseGuards(OrganizationAccessGuard)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get(':orgId')
  async findOne(@CurrentMembership() membership: ActiveMembership) {
    const organization = await this.organizations.findOne(
      membership.organizationId,
    );
    return { ...organization, role: membership.role };
  }

  /** The letterhead and standard terms printed on quotations. */
  @Put(':orgId')
  @Roles('SUPER_ADMIN')
  async update(
    @CurrentMembership() membership: ActiveMembership,
    @Body() dto: UpdateOrganizationDto,
  ) {
    const organization = await this.organizations.update(
      membership.organizationId,
      dto,
    );
    return { ...organization, role: membership.role };
  }

  /** The ready-made quotation themes and their colours. */
  @Get(':orgId/quotation-themes')
  themes() {
    return QUOTATION_THEMES;
  }

  /** Theme, colours, cover page and quotation numbering. */
  @Put(':orgId/quotation-design')
  @Roles('SUPER_ADMIN')
  async updateDesign(
    @CurrentMembership() membership: ActiveMembership,
    @Body() dto: UpdateQuotationDesignDto,
  ) {
    const organization = await this.organizations.updateDesign(
      membership.organizationId,
      dto,
    );
    return { ...organization, role: membership.role };
  }

  /** Every member may see the images: they appear on quotations. */
  @Get(':orgId/images/:kind')
  async image(
    @CurrentMembership() membership: ActiveMembership,
    @Param('kind', ImageKindPipe) kind: ImageKind,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { bytes, type } = await this.organizations.image(
      membership.organizationId,
      kind,
    );
    response.set({
      'Content-Type': type,
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(bytes);
  }

  /** Upload as multipart form data, field "file". */
  @Put(':orgId/images/:kind')
  @Roles('SUPER_ADMIN')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: businessConfig.images.maxBytes, files: 1 },
    }),
  )
  async saveImage(
    @CurrentMembership() membership: ActiveMembership,
    @Param('kind', ImageKindPipe) kind: ImageKind,
    @UploadedFile() file: UploadedImage | undefined,
  ) {
    const organization = await this.organizations.saveImage(
      membership.organizationId,
      kind,
      file?.buffer,
    );
    return { ...organization, role: membership.role };
  }

  @Delete(':orgId/images/:kind')
  @Roles('SUPER_ADMIN')
  async removeImage(
    @CurrentMembership() membership: ActiveMembership,
    @Param('kind', ImageKindPipe) kind: ImageKind,
  ) {
    const organization = await this.organizations.removeImage(
      membership.organizationId,
      kind,
    );
    return { ...organization, role: membership.role };
  }
}
