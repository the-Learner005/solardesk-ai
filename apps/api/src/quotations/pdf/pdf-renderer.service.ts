import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import puppeteer, { type Browser } from 'puppeteer';
import { businessConfig } from '../../config/business.config.js';

/**
 * Turns HTML into a PDF with a hidden Chrome (Puppeteer).
 * One Chrome is started at the first PDF and kept running; each PDF gets its
 * own tab, closed straight after. Like a print shop that stays open.
 */
@Injectable()
export class PdfRendererService implements OnModuleDestroy {
  private readonly logger = new Logger(PdfRendererService.name);
  private browser: Promise<Browser> | null = null;

  async render(html: string): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();
    try {
      // The page is our own HTML with images inside it. It may not run
      // scripts or load anything from the network.
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        const url = request.url();
        if (url.startsWith('data:') || url === 'about:blank') {
          void request.continue();
        } else {
          void request.abort();
        }
      });
      await page.setContent(html, {
        waitUntil: 'load',
        timeout: businessConfig.pdf.timeoutMs,
      });
      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
        timeout: businessConfig.pdf.timeoutMs,
      });
      return Buffer.from(pdf);
    } finally {
      await page.close().catch(() => undefined);
    }
  }

  private getBrowser(): Promise<Browser> {
    if (!this.browser) {
      this.logger.log('Starting Chrome for PDFs');
      const starting = puppeteer.launch({ headless: true });
      // If Chrome stops (crash), start a new one next time.
      starting
        .then((browser) =>
          browser.on('disconnected', () => {
            if (this.browser === starting) this.browser = null;
          }),
        )
        .catch(() => {
          if (this.browser === starting) this.browser = null;
        });
      this.browser = starting;
    }
    return this.browser;
  }

  async onModuleDestroy() {
    if (!this.browser) return;
    const browser = await this.browser.catch(() => null);
    await browser?.close().catch(() => undefined);
  }
}
