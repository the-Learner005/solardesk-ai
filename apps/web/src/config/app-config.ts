// Every product decision the screens follow lives here, not in the pages.
// Change a value and the whole app follows. Words are in src/i18n, not here.

export const appConfig = {
  /** Used when the person has not chosen a language. Must exist in src/i18n/index.ts. */
  defaultLanguage: 'en',

  /** Menu items. `false` hides the item everywhere (sidebar, phone tabs, dashboard). */
  features: {
    clients: true,
    projects: true,
    quotations: true,
    products: true,
    team: true,
    company: true,
    /** The AI assistant (speak or type to make quotations). The page says "coming soon" until it is built. */
    assistant: true,
    /** Not built yet: shown greyed out with a "Soon" label while true. */
    invoices: true,
    /** The live solar scene behind the dashboard greeting. */
    dashboardScene: true,
  },

  /** The phone tab bar, left to right. Five fit well; "Account" is in the top bar. */
  phoneTabs: ['dashboard', 'clients', 'assistant', 'quotations', 'projects'],
  /** This tab is drawn as the big round button in the middle of the phone tab bar. */
  phoneMainTab: 'assistant',

  /** Company pictures are made smaller in the browser before upload (longest side, in pixels). */
  images: {
    logo: { maxSide: 1000, type: 'image/png' },
    cover: { maxSide: 2000, type: 'image/jpeg' },
    stamp: { maxSide: 700, type: 'image/png' },
    /** The API refuses bigger files. */
    maxBytes: 2 * 1024 * 1024,
  },

  auth: {
    /** Same as the API's minimum. */
    passwordMin: 8,
    /** Digits in the emailed code. */
    codeDigits: 6,
    /** The API sends at most one email per minute; the button waits as long. */
    resendWaitSeconds: 60,
  },

  /** Suggestions only: any city can be typed. Same spelling keeps city reports tidy. */
  citySuggestions: [
    'Abbottabad', 'Bahawalpur', 'Dera Ghazi Khan', 'Faisalabad', 'Gujranwala', 'Gujrat', 'Hyderabad',
    'Islamabad', 'Jhang', 'Jhelum', 'Karachi', 'Kasur', 'Lahore', 'Larkana', 'Mardan', 'Mirpur',
    'Multan', 'Muzaffarabad', 'Okara', 'Peshawar', 'Quetta', 'Rahim Yar Khan', 'Rawalpindi',
    'Sahiwal', 'Sargodha', 'Sheikhupura', 'Sialkot', 'Sukkur', 'Swat', 'Wah Cantt',
  ],

  /** How long a search waits after the last key press, in milliseconds. */
  searchDelayMs: 300,

  /** The most a field accepts. The same limits are checked again by the API. */
  limits: {
    name: 120,
    productName: 200,
    productCode: 30,
    phone: 20,
    email: 254,
    address: 250,
    city: 80,
    notes: 2000,
    itemDescription: 1000,
    itemMemo: 300,
    productDescription: 1000,
    website: 200,
    quotationPrefix: 10,
    terms: 5000,
    search: 100,
  },

  /** Whole digits and decimals each number field accepts (matches the API). */
  numbers: {
    price: { digits: 8, decimals: 2 },
    quantity: { digits: 5, decimals: 2 },
    discount: { digits: 12, decimals: 2 },
    taxPercent: { digits: 3, decimals: 2, max: 100 },
    systemSizeKw: { digits: 5, decimals: 2 },
    quotationDigits: { digits: 1, decimals: 0, min: 1, max: 9 },
    quotationValidDays: { digits: 3, decimals: 0, min: 1, max: 365 },
    nextQuotationNumber: { digits: 9, decimals: 0 },
  },
} as const

export type Feature = keyof typeof appConfig.features
