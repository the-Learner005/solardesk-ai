import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ActiveMembership } from '../../auth/auth.types.js';
import { editConflict } from '../../common/edit-conflict.js';
import { MailService } from '../../mail/mail.service.js';
import type { EmailQuotationDto } from '../quotation.dto.js';
import { quotationEmail } from './quotation-email.js';
import { themeColours } from '../../config/quotation-themes.js';
import type { ImageKind } from '../../organizations/dto/organization.dto.js';
import { OrganizationsService } from '../../organizations/organizations.service.js';
import { calculateTotals } from '../totals.js';
import { QuotationsService, formatReference } from '../quotations.service.js';
import { PdfRendererService } from './pdf-renderer.service.js';
import { quotationHtml, type PdfData } from './quotation-html.js';
import { pdfText } from './text/index.js';

@Injectable()
export class QuotationPdfService {
  private readonly logger = new Logger(QuotationPdfService.name);

  constructor(
    private readonly quotations: QuotationsService,
    private readonly organizations: OrganizationsService,
    private readonly renderer: PdfRendererService,
    private readonly mail: MailService,
  ) {}

  /**
   * Emails the PDF to the client. A draft is marked as sent first, so the PDF
   * shows the final, frozen quotation. Sending again later is allowed.
   */
  async email(
    membership: ActiveMembership,
    id: string,
    dto: EmailQuotationDto,
  ) {
    const { organizationId } = membership;
    const current = await this.quotations.findOne(organizationId, id);
    if (current.version !== dto.version) throw editConflict('quotation');
    if (current.status === 'DRAFT') {
      await this.quotations.changeStatus(membership, id, {
        status: 'SENT',
        version: dto.version,
      });
    }
    const q = await this.quotations.findOne(organizationId, id);
    const { pdf, fileName } = await this.quotation(organizationId, id);
    const { text, theme, company } = await this.common(organizationId);
    try {
      await this.mail.send(
        quotationEmail({
          text,
          theme,
          company,
          quotation: {
            reference: q.reference,
            total: q.total.toString(),
            validUntil: q.validUntil,
          },
          to: dto.to,
          message: dto.message,
          pdf,
          fileName,
        }),
      );
    } catch (error) {
      this.logger.error(
        `Could not email quotation ${q.reference}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(
        'The email could not be sent. Please try again in a few minutes.',
      );
    }
    return q;
  }

  /** The real quotation, as the client will receive it. */
  async quotation(organizationId: string, id: string) {
    const q = await this.quotations.findOne(organizationId, id);
    const data = await this.common(organizationId);
    const pdf = await this.renderer.render(
      quotationHtml({
        ...data,
        quotation: {
          reference: q.reference,
          status: q.status,
          issueDate: q.issueDate,
          validUntil: q.validUntil,
          customerName: q.customerName,
          customerPhone: q.customerPhone,
          customerEmail: q.customerEmail,
          customerAddress: q.customerAddress,
          notes: q.notes,
          terms: q.terms,
          subtotal: q.subtotal.toString(),
          discount: q.discount.toString(),
          taxPercent: q.taxPercent.toString(),
          taxAmount: q.taxAmount.toString(),
          total: q.total.toString(),
          createdBy: q.createdBy?.user.name ?? null,
          createdAt: q.createdAt,
          projectName: q.project.name,
          systemSizeKw: q.project.systemSizeKw?.toString() ?? null,
          items: q.items.map((item) => ({
            code: item.code,
            description: item.description,
            memo: item.memo,
            unit: item.unit,
            quantity: item.quantity.toString(),
            unitPrice: item.unitPrice.toString(),
            lineTotal: item.lineTotal.toString(),
          })),
        },
      }),
    );
    return { pdf, fileName: `${q.reference} ${q.customerName}.pdf` };
  }

  /** A made-up quotation with the company's saved design ("Preview PDF"). */
  async sample(organizationId: string) {
    const data = await this.common(organizationId);
    const company = await this.organizations.findOne(organizationId);
    const { sample } = data.text;
    const totals = calculateTotals(
      sample.items.map((i) => ({ quantity: i.quantity, unitPrice: i.price })),
      '0',
      '0',
    );
    const today = new Date().toISOString().slice(0, 10);
    const pdf = await this.renderer.render(
      quotationHtml({
        ...data,
        quotation: {
          reference: formatReference(company.nextQuotationNumber, company),
          status: 'SENT',
          issueDate: today,
          validUntil: today,
          customerName: sample.customerName,
          customerPhone: sample.customerPhone,
          customerEmail: null,
          customerAddress: sample.customerAddress,
          notes: sample.memo,
          terms: company.quotationTerms ?? sample.terms,
          subtotal: totals.subtotal.toString(),
          discount: '0',
          taxPercent: '0',
          taxAmount: '0',
          total: totals.total.toString(),
          createdBy: sample.createdBy,
          createdAt: new Date(),
          projectName: sample.project,
          systemSizeKw: '10',
          items: sample.items.map((item, i) => ({
            code: item.code,
            description: item.description,
            memo: item.memo,
            unit: item.unit as PdfData['quotation']['items'][number]['unit'],
            quantity: item.quantity,
            unitPrice: item.price,
            lineTotal: totals.lineTotals[i].toString(),
          })),
        },
      }),
    );
    return { pdf, fileName: `${company.name}.pdf` };
  }

  /** Company, theme, images and words: the same for every quotation. */
  private async common(
    organizationId: string,
  ): Promise<Omit<PdfData, 'quotation'>> {
    const company = await this.organizations.findOne(organizationId);
    const [logo, cover, stamp] = await Promise.all(
      (['logo', 'cover', 'stamp'] as ImageKind[]).map((kind) =>
        company.images[kind]
          ? this.dataUrl(organizationId, kind)
          : Promise.resolve(null),
      ),
    );
    return {
      text: pdfText(),
      theme: themeColours(company),
      company,
      images: { logo, cover, stamp },
    };
  }

  private async dataUrl(organizationId: string, kind: ImageKind) {
    try {
      const { bytes, type } = await this.organizations.image(
        organizationId,
        kind,
      );
      return `data:${type};base64,${bytes.toString('base64')}`;
    } catch {
      return null; // a missing file must not stop the PDF
    }
  }
}
