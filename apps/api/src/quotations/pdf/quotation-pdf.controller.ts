import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Param,
  ParseUUIDPipe,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { ActiveMembership } from '../../auth/auth.types.js';
import { CurrentMembership, Roles } from '../../auth/decorators.js';
import { STAFF } from '../../common/roles.js';
import { OrganizationAccessGuard } from '../../organizations/organization-access.guard.js';
import { EmailQuotationDto } from '../quotation.dto.js';
import { QuotationPdfService } from './quotation-pdf.service.js';

@Controller('organizations/:orgId')
@UseGuards(OrganizationAccessGuard)
export class QuotationPdfController {
  constructor(private readonly pdfs: QuotationPdfService) {}

  @Get('quotations/:id/pdf')
  @Roles(...STAFF)
  async quotation(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { pdf, fileName } = await this.pdfs.quotation(
      membership.organizationId,
      id,
    );
    return send(response, pdf, fileName);
  }

  /** Emails the PDF to the client (at most 10 a minute, against misuse). */
  @Post('quotations/:id/email')
  @HttpCode(200)
  @Roles(...STAFF)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  email(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmailQuotationDto,
  ) {
    return this.pdfs.email(membership, id, dto);
  }

  /** A made-up quotation in the company's design, to check the look. */
  @Get('quotation-design/preview')
  @Roles('SUPER_ADMIN')
  async preview(
    @CurrentMembership() membership: ActiveMembership,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { pdf, fileName } = await this.pdfs.sample(membership.organizationId);
    return send(response, pdf, fileName);
  }
}

function send(response: Response, pdf: Buffer, fileName: string) {
  // A plain fallback name plus the exact name (any language) for modern browsers.
  const plain = fileName.replace(/[^\w .-]/g, '_');
  response.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    'Cache-Control': 'no-store',
  });
  return new StreamableFile(pdf);
}
