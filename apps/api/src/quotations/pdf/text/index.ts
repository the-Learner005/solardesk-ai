import { businessConfig } from '../../../config/business.config.js';
import { en, type PdfText } from './en.js';

/** The languages quotations can be printed in. */
const LANGUAGES: Record<string, PdfText> = { en };

/** The words for the language in business.config.ts (English if unknown). */
export function pdfText(): PdfText {
  return LANGUAGES[businessConfig.pdf.language] ?? en;
}

/** "Tax amount ({percent}%)" + { percent: 5 } -> "Tax amount (5%)". */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (all, name: string) =>
    name in values ? String(values[name]) : all,
  );
}

export type { PdfText };
