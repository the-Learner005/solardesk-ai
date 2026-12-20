import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service.js';

/** Email sending, available to every module (like PrismaModule). */
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
