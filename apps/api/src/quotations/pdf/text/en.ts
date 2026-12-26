// Every word printed on the quotation PDF. To print in another language, copy
// this file (e.g. ur.ts), translate the words, and add it in ./index.ts.

export const en = {
  /** For numbers and dates. */
  locale: 'en-GB',
  /** Page direction: 'rtl' for Urdu or Arabic. */
  direction: 'ltr' as 'ltr' | 'rtl',

  cover: {
    titleSmall: 'Project',
    titleBig: 'Proposal',
    preparedFor: 'Prepared for',
    system: '{size} kW solar system',
  },

  contact: {
    phone: 'Phone',
    email: 'Email',
    website: 'Website',
    headOffice: 'Head office',
    branchOffice: 'Branch office',
  },

  title: 'Quotation',
  draftMark: 'Draft',

  info: {
    status: 'Status',
    customer: 'Customer',
    phone: 'Phone',
    email: 'Email',
    billAddress: 'Bill address',
    memo: 'Memo',
    issueDate: 'Quotation date',
    validUntil: 'Valid until',
    number: 'Quotation no.',
    project: 'Project',
    systemSize: 'System size',
    discount: 'Discount',
  },

  statuses: {
    DRAFT: 'Draft',
    SENT: 'Sent',
    ACCEPTED: 'Approved',
    REJECTED: 'Rejected',
  },

  table: {
    seq: 'No.',
    item: 'Item',
    description: 'Description',
    memo: 'Memo',
    unit: 'UOM',
    quantity: 'Qty',
    price: 'Price',
    amount: 'Amount',
    total: 'Total',
  },

  units: {
    PIECE: 'Pc(s)',
    SET: 'Set',
    JOB: 'Job',
    METER: 'Meter',
    FOOT: 'Foot',
    WATT: 'Watt',
    KILOWATT: 'kW',
  },

  totals: {
    subtotal: 'Total amount',
    discount: 'Discount',
    tax: 'Tax amount ({percent}%)',
    taxNone: 'Tax amount',
    total: 'Gross amount',
  },

  /** "Rs 1,673,200" */
  money: 'Rs {amount}',
  kw: '{size} kW',

  signatures: {
    company: 'Stamp and signature by company',
    customer: 'On behalf of customer',
  },

  terms: 'Terms and conditions',

  footer: {
    createdBy: 'Created by',
    createdDate: 'Created date',
    page: 'Page',
  },

  /** The email that carries the PDF to the client. */
  email: {
    subject: 'Quotation {reference} from {company}',
    preview: 'Your quotation {reference} is attached.',
    total: 'Total: {amount}',
    validUntil: 'Valid until {date}',
    attached: 'The quotation is attached as a PDF.',
  },

  /** The made-up quotation shown by "Preview PDF" on the Company page. */
  sample: {
    customerName: 'Mr Ahmed',
    customerPhone: '+923001234567',
    customerAddress: 'Street 4, Sector C, Islamabad',
    project: '10 kW hybrid system',
    memo: '10 kW panels with 12 kW hybrid inverter and 16 kWh lithium battery.',
    createdBy: 'Anosh',
    terms:
      '1. 60% advance, 40% after installation.\n2. Burnt-out equipment is not covered by warranty.\n3. Two years of free after-sale service.',
    items: [
      {
        code: 'SP-1003',
        description:
          'Solar panels: LONGi Hi-MO X10 645 W bifacial, A grade, Tier 1. 12-year product and 25-year performance warranty.',
        memo: '645 W x 16 = 10 kW',
        unit: 'PIECE',
        quantity: '16',
        price: '27700',
      },
      {
        code: 'IN-2002',
        description: 'Hybrid inverter 12 kW, IP66, 5-year warranty',
        memo: null,
        unit: 'PIECE',
        quantity: '1',
        price: '335000',
      },
      {
        code: 'ST-302',
        description:
          'Customised structure (I-beams) 2.5" x 5" with GI C-channel, red-oxide primer and enamel paint',
        memo: '16 panels',
        unit: 'PIECE',
        quantity: '16',
        price: '10000',
      },
      {
        code: 'BT-801',
        description: 'Lithium-ion battery 16 kWh, 10-year warranty',
        memo: null,
        unit: 'PIECE',
        quantity: '1',
        price: '580000',
      },
      {
        code: 'SV-1101',
        description: 'System installation',
        memo: null,
        unit: 'JOB',
        quantity: '1',
        price: '30000',
      },
    ],
  },
};

export type PdfText = typeof en;
