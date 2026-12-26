import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { join } from 'node:path';
import { isLocalMailHost } from '../config/env.validation.js';
import { HEADER_IMAGE_ID } from './email-layout.js';

export interface MailMessage {
  to: string;
  /** Shown on locked phones and written to logs: never put a secret here. */
  subject: string;
  text: string;
  html: string;
  /** Files sent with the email, e.g. a quotation PDF. */
  attachments?: { filename: string; content: Buffer; contentType: string }[];
  /** Where answers go, e.g. the company's own email. */
  replyTo?: string;
  /** Sender name shown in the inbox; the address stays ours. */
  fromName?: string;
  /** false: the email does not use the Solar Pilot layout and its picture. */
  usesLayout?: boolean;
}

/**
 * Sends emails over SMTP. In development that is Mailpit (a fake inbox at
 * http://localhost:8025); in production a real provider such as AWS SES.
 * Only the settings change, never this code.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly from: { name: string; address: string };

  constructor(config: ConfigService) {
    const host = config.getOrThrow<string>('SMTP_HOST');
    const port = config.getOrThrow<number>('SMTP_PORT');
    const user = config.get<string>('SMTP_USER');
    this.transporter = createTransport({
      host,
      port,
      // Port 465 uses TLS from the start; other ports upgrade with STARTTLS.
      secure: port === 465,
      // Outside this computer, refuse to send unless the line is encrypted.
      requireTLS: !isLocalMailHost(host),
      tls: { minVersion: 'TLSv1.2' },
      connectionTimeout: 10_000,
      socketTimeout: 20_000,
      auth: user
        ? { user, pass: config.getOrThrow<string>('SMTP_PASSWORD') }
        : undefined,
    });
    this.from = {
      name: config.getOrThrow<string>('MAIL_FROM_NAME'),
      address: config.getOrThrow<string>('MAIL_FROM_ADDRESS'),
    };
  }

  async send(message: MailMessage): Promise<void> {
    const { attachments = [], fromName, usesLayout = true, ...rest } = message;
    await this.transporter.sendMail({
      ...rest,
      from: { ...this.from, name: fromName ?? this.from.name },
      // Asks out-of-office programs not to reply to automatic emails.
      headers: usesLayout ? { 'Auto-Submitted': 'auto-generated' } : {},
      attachments: [
        ...attachments,
        // The picture travels inside the email, so it shows without a public
        // website and nothing is loaded from outside.
        ...(usesLayout
          ? [
              {
                filename: 'solar-pilot.jpg',
                path: join(import.meta.dirname, 'assets', 'email-header.jpg'),
                cid: HEADER_IMAGE_ID,
                contentDisposition: 'inline' as const,
              },
            ]
          : []),
      ],
    });
  }

  /**
   * Sends without making the caller wait. The API answers just as fast
   * whether or not an email went out, so response times do not reveal
   * which email addresses have accounts. Failures are logged, not thrown.
   *
   * Later, a job queue (BullMQ) will add retries; see IMPLEMENTATION_STATUS.md.
   */
  sendInBackground(message: MailMessage): void {
    this.send(message).catch((error: unknown) => {
      this.logger.error(
        `Could not send "${message.subject}" email`,
        error instanceof Error ? error.stack : String(error),
      );
    });
  }
}
