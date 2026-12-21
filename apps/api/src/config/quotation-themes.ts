// Ready-made looks for the quotation PDF. A company picks one, and can
// replace its two colours with its own. Add a theme here and it appears in
// the web app's list (its name goes in the web language file:
// company.themes.<key>).

export interface QuotationTheme {
  /** Big shapes, headings, table header. */
  primary: string;
  /** Thin stripes and small accents. */
  secondary: string;
  /** The dark part of the page header. */
  dark: string;
}

export const QUOTATION_THEMES = {
  'solar-green': { primary: '#a6ce39', secondary: '#0b78be', dark: '#1e1e1e' },
  'ocean-blue': { primary: '#1a5f96', secondary: '#ffb42e', dark: '#0d1a2b' },
  'sunset-orange': {
    primary: '#f28c28',
    secondary: '#1f3a5f',
    dark: '#222222',
  },
  emerald: { primary: '#0f8a5f', secondary: '#f2b705', dark: '#10231c' },
  'royal-navy': { primary: '#1d2f6f', secondary: '#c9a227', dark: '#0b1226' },
  graphite: { primary: '#3a3f47', secondary: '#e4572e', dark: '#16181b' },
} as const satisfies Record<string, QuotationTheme>;

export type QuotationThemeKey = keyof typeof QUOTATION_THEMES;

export const THEME_KEYS = Object.keys(QUOTATION_THEMES) as QuotationThemeKey[];

/** The theme's colours, with the company's own colours on top. */
export function themeColours(company: {
  quotationTheme: string;
  themePrimary: string | null;
  themeSecondary: string | null;
}): QuotationTheme {
  const base =
    QUOTATION_THEMES[company.quotationTheme as QuotationThemeKey] ??
    QUOTATION_THEMES['solar-green'];
  return {
    primary: company.themePrimary ?? base.primary,
    secondary: company.themeSecondary ?? base.secondary,
    dark: base.dark,
  };
}
