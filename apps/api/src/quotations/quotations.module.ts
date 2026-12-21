import { Module } from '@nestjs/common';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { PdfRendererService } from './pdf/pdf-renderer.service.js';
import { QuotationPdfController } from './pdf/quotation-pdf.controller.js';
import { QuotationPdfService } from './pdf/quotation-pdf.service.js';
import { QuotationsController } from './quotations.controller.js';
import { QuotationsService } from './quotations.service.js';

@Module({
  imports: [OrganizationsModule],
  controllers: [QuotationsController, QuotationPdfController],
  providers: [QuotationsService, QuotationPdfService, PdfRendererService],
})
export class QuotationsModule {}
