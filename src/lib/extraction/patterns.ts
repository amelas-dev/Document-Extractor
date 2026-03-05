import { DocumentType } from '../types/documents';

// ─── Shared Regex Patterns ─────────────────────────────────────────────────

/** Strict currency: requires $ sign */
export const CURRENCY_STRICT =
  /[−\u2212-]?\$[\d,]+(?:\.\d{2})?|\(?\$[\d,]+(?:\.\d{2})?\)?/;

/**
 * Relaxed currency: bare numeric amounts without $.
 * Use ONLY in anchored contexts (near labels like "Amount Due", "Balance").
 * Handles: 17,773.34 | 17,773.34 CR | 17,773.34- | (17,773.34) | −17,773.34
 */
export const CURRENCY_BARE =
  /[−\u2212-]?[\d,]+\.\d{2}(?:\s*(?:CR|DR))?|[\d,]+\.\d{2}[−-]|\(?[\d,]+\.\d{2}\)?/;

export const PERCENTAGE = /[−\u2212-]?\d+(?:\.\d+)?%/;

export const DATE_PATTERN =
  /\d{1,2}\/\d{1,2}\/\d{2,4}|\w+ \d{1,2},?\s*\d{4}|\d{4}-\d{2}-\d{2}/;

export const EIN_PATTERN = /\d{2}-\d{7}|\d{3}-\d{3}-\d{2}|\d{3}-\d{2}-\d{4}/;

export const SSN_PATTERN = /\d{3}-\d{2}-\d{4}|\*{3}-\*{2}-\d{4}/;

export const ACCOUNT_NUM = /(?:Account|Acct)[\s#:]*([*\d]{4,})/i;

// ─── Parsing Helpers ────────────────────────────────────────────────────────

/**
 * Parse a currency string into a number.
 * Handles: "$1,234.56", "($500.00)", "1,234.56", "500.00-", "500.00 CR",
 *          "−$100.00", "-$100.00", "500.00 DR"
 * Returns null if unparseable.
 */
export function parseCurrency(value: string | undefined | null): number | null {
  if (!value || value === 'N/A' || value === 'n/a') return null;

  let cleaned = value.trim();

  // Detect negative: parentheses, leading minus/unicode minus, trailing minus, CR notation
  let negative = false;

  // (amount) → negative
  if (/^\(.*\)$/.test(cleaned)) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }

  // Leading −, \u2212, or -
  if (/^[−\u2212-]/.test(cleaned)) {
    negative = true;
    cleaned = cleaned.replace(/^[−\u2212-]/, '');
  }

  // Trailing - or CR (credit = negative from bank's perspective depends on context,
  // but we treat CR as negative and DR as positive for consistency)
  if (/[−-]$/.test(cleaned)) {
    negative = true;
    cleaned = cleaned.replace(/[−-]$/, '');
  }
  if (/\s*CR$/i.test(cleaned)) {
    negative = true;
    cleaned = cleaned.replace(/\s*CR$/i, '');
  }
  if (/\s*DR$/i.test(cleaned)) {
    cleaned = cleaned.replace(/\s*DR$/i, '');
  }

  // Strip $ and commas
  cleaned = cleaned.replace(/[$,]/g, '').trim();

  const num = parseFloat(cleaned);
  if (isNaN(num)) return null;

  return negative ? -num : num;
}

/**
 * Parse a percentage string into a number.
 * Handles: "8.5%", "-2.3%", "−0.5%"
 * Returns null if unparseable.
 */
export function parsePercentage(value: string | undefined | null): number | null {
  if (!value || value === 'N/A' || value === 'n/a') return null;

  let cleaned = value.trim();

  // Remove % sign
  cleaned = cleaned.replace(/%$/, '');

  // Normalize unicode minus
  cleaned = cleaned.replace(/[−\u2212]/g, '-');

  const num = parseFloat(cleaned);
  if (isNaN(num)) return null;

  return num;
}

const MONTH_NAMES: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/**
 * Parse a date string into a Date object.
 * Handles: "01/15/2024", "January 15, 2024", "2024-01-15", "Jan 15 2024"
 * Returns null if unparseable.
 */
export function parseDate(value: string | undefined | null): Date | null {
  if (!value || value === 'N/A' || value === 'n/a') return null;

  const cleaned = value.trim();

  // ISO format: YYYY-MM-DD
  const isoMatch = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const d = new Date(parseInt(isoMatch[1]), parseInt(isoMatch[2]) - 1, parseInt(isoMatch[3]));
    if (!isNaN(d.getTime())) return d;
  }

  // US format: MM/DD/YYYY, MM/DD/YY, MM-DD-YYYY, or MM-DD-YY
  const usMatch = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (usMatch) {
    let year = parseInt(usMatch[3]);
    if (year < 100) year += 2000;
    const d = new Date(year, parseInt(usMatch[1]) - 1, parseInt(usMatch[2]));
    if (!isNaN(d.getTime())) return d;
  }

  // Named month: "January 15, 2024" or "Jan 15 2024"
  const namedMatch = cleaned.match(/^(\w+)\s+(\d{1,2}),?\s*(\d{4})$/);
  if (namedMatch) {
    const monthIdx = MONTH_NAMES[namedMatch[1].toLowerCase()];
    if (monthIdx !== undefined) {
      const d = new Date(parseInt(namedMatch[3]), monthIdx, parseInt(namedMatch[2]));
      if (!isNaN(d.getTime())) return d;
    }
  }

  return null;
}

// ─── Page Resolution ────────────────────────────────────────────────────────

/**
 * Given full text with `--- Page N ---` markers and a character index,
 * resolve which page that index falls on.
 */
export function resolvePageNumber(text: string, matchIndex: number): number | null {
  const pageMarkerPattern = /--- Page (\d+) ---/g;
  let lastPage: number | null = null;
  let match;
  while ((match = pageMarkerPattern.exec(text)) !== null) {
    if (match.index > matchIndex) break;
    lastPage = parseInt(match[1], 10);
  }
  return lastPage;
}

// ─── Field Type Classification ──────────────────────────────────────────────

/** Fields that should contain currency values, by document type */
export const CURRENCY_FIELDS: Partial<Record<DocumentType, Set<string>>> = {
  'bank-statement': new Set([
    'openingBalance', 'closingBalance', 'totalDeposits', 'totalWithdrawals',
  ]),
  'loan-statement': new Set([
    'currentBalance', 'previousBalance', 'amountDue', 'principalDue',
    'interestDue', 'lateFees', 'pastDuePayments', 'advances', 'payments',
  ]),
  'schedule-k1': new Set([
    'box1OrdinaryBusinessIncome', 'box2NetRentalRealEstate', 'box3OtherNetRentalIncome',
    'box4aGuaranteedPaymentsServices', 'box4bGuaranteedPaymentsCapital', 'box4cTotalGuaranteedPayments',
    'box5InterestIncome', 'box6aOrdinaryDividends', 'box6bQualifiedDividends', 'box6cDividendEquivalents',
    'box7Royalties', 'box8NetShortTermCapitalGain',
    'box9aNetLongTermCapitalGain', 'box9bCollectiblesGain', 'box9cUnrecapturedSection1250Gain',
    'box10NetSection1231Gain', 'box11OtherIncome', 'box12Section179Deduction',
    'box13OtherDeductions', 'box14SelfEmploymentEarnings', 'box15Credits',
    'box17AmtItems', 'box18TaxExemptIncome', 'box19Distributions',
    'box21ForeignTaxesPaid',
    // Liabilities
    'nonrecourseBeginning', 'nonrecourseEnding',
    'qualifiedNonrecourseBeginning', 'qualifiedNonrecourseEnding',
    'recourseBeginning', 'recourseEnding',
    // Capital account
    'beginningCapitalAccount', 'capitalContributed', 'currentYearNetIncome',
    'otherIncreaseDecrease', 'withdrawalsAndDistributions', 'endingCapitalAccount',
  ]),
  'agreement': new Set([
    'principalAmount',
  ]),
  'valuation': new Set([
    'nav', 'costBasis', 'unrealizedGainLoss', 'pricePerUnit',
  ]),
  'promissory-note': new Set([
    'principalAmount',
  ]),
  'unit-purchase-agreement': new Set([
    'totalPurchasePrice', 'pricePerUnit',
  ]),
  'lpa': new Set([
    'aggregateCapitalCommitments',
  ]),
  'expense-report': new Set([
    'reportTotal',
  ]),
};

/** Fields that should contain percentage values, by document type */
export const PERCENTAGE_FIELDS: Partial<Record<DocumentType, Set<string>>> = {
  'schedule-k1': new Set([
    'profitBeginning', 'profitEnding', 'lossBeginning', 'lossEnding',
    'capitalShareBeginning', 'capitalShareEnding',
  ]),
  'agreement': new Set(['interestRate']),
  'promissory-note': new Set([
    'initialInterestRate', 'defaultInterestRateFirstTier', 'defaultInterestRateSecondTier',
  ]),
  'valuation': new Set(['irr']),
  'lpa': new Set(['managementFeeRate', 'tier2PreferredReturnRate']),
};

/** Fields that should contain date values, by document type */
export const DATE_FIELDS: Partial<Record<DocumentType, Set<string>>> = {
  'bank-statement': new Set([
    'statementPeriodStart', 'statementPeriodEnd',
  ]),
  'loan-statement': new Set([
    'statementClosingDate', 'paymentDueDate', 'maturityDate',
  ]),
  'schedule-k1': new Set([]),
  'agreement': new Set(['maturityDate']),
  'promissory-note': new Set(['maturityDate', 'effectiveDate']),
  'unit-purchase-agreement': new Set(['closingDate', 'effectiveDate']),
  'valuation': new Set(['valuationDate']),
  'lpa': new Set(['executionDate']),
  'expense-report': new Set(['submissionDate']),
};

/** Fields that are required (must not be N/A), by document type */
export const REQUIRED_FIELDS: Partial<Record<DocumentType, Set<string>>> = {
  'bank-statement': new Set([
    'openingBalance', 'closingBalance',
  ]),
  'loan-statement': new Set([
    'currentBalance', 'amountDue',
  ]),
  'schedule-k1': new Set([
    'partnershipEin', 'taxYear',
  ]),
  'agreement': new Set(['principalAmount']),
  'promissory-note': new Set(['principalAmount', 'borrowerLegalName', 'lenderLegalName']),
  'unit-purchase-agreement': new Set(['totalPurchasePrice']),
  'valuation': new Set(['nav']),
  'lpa': new Set(['fundName']),
  'expense-report': new Set(['employeeName', 'reportTotal']),
};
