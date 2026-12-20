import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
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
  private readonly from: string;

  constructor(config: ConfigService) {
    const port = config.getOrThrow<number>('SMTP_PORT');
    const user = config.get<string>('SMTP_USER');
    this.transporter = createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),
      port,
      // Port 465 uses TLS from the start; other ports upgrade with STARTTLS.
      secure: port === 465,
      auth: user
        ? { user, pass: config.getOrThrow<string>('SMTP_PASSWORD') }
        : undefined,
    });
    this.from = config.getOrThrow<string>('MAIL_FROM');
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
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
