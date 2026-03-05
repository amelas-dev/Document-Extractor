import { DocumentType, FieldEvidence } from '../types/documents';
import {
  CURRENCY_STRICT,
  CURRENCY_BARE,
  PERCENTAGE,
  DATE_PATTERN,
  EIN_PATTERN,
  SSN_PATTERN,
  ACCOUNT_NUM,
  resolvePageNumber,
} from './patterns';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface FieldCandidate {
  value: string;
  evidence: FieldEvidence;
  score: number;
}

export interface DeterministicResult {
  fields: Record<string, string>;
  evidence: Record<string, FieldEvidence>;
  alternatives: Record<string, FieldCandidate[]>;
}

interface CandidateMatch {
  value: string;
  anchor: string;
  anchorIndex: number;
  matchIndex: number;
  distanceFromAnchor: number;
  sameLine: boolean;
  page: number | null;
  score: number;
}

// ─── Field Definition ───────────────────────────────────────────────────────

interface FieldDef {
  anchors: string[];
  pattern: RegExp;
  /** Use bare currency pattern (no $ required) instead of strict */
  bareCurrency?: boolean;
  searchWindow?: number;
}

/** Generate bare-currency variants for given field keys. */
function toBareFields(fields: Record<string, FieldDef>, keys: string[]): Record<string, FieldDef> {
  return Object.fromEntries(keys.map(k => [k, { ...fields[k], bareCurrency: true }]));
}

// ─── Multi-Candidate Extraction Engine ──────────────────────────────────────

function scoreCandidateMatch(c: CandidateMatch): number {
  let score = 100;
  score -= c.distanceFromAnchor * 0.5;
  if (c.sameLine) score += 30;
  return score;
}

/**
 * Find ALL matches for a pattern near ALL occurrences of ALL anchors.
 * Score them and return the best + alternatives.
 */
function extractByAnchor(
  text: string,
  anchors: string[],
  pattern: RegExp,
  searchWindow: number = 200
): { best: CandidateMatch | null; alternatives: CandidateMatch[] } {
  const candidates: CandidateMatch[] = [];
  const lowerText = text.toLowerCase();

  for (const anchor of anchors) {
    const lowerAnchor = anchor.toLowerCase();
    let searchFrom = 0;

    while (true) {
      const idx = lowerText.indexOf(lowerAnchor, searchFrom);
      if (idx === -1) break;
      searchFrom = idx + 1;

      const windowEnd = Math.min(idx + searchWindow, text.length);
      const window = text.substring(idx, windowEnd);
      const globalPattern = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
      let match;

      while ((match = globalPattern.exec(window)) !== null) {
        const c: CandidateMatch = {
          value: match[0].trim(),
          anchor,
          anchorIndex: idx,
          matchIndex: idx + match.index,
          distanceFromAnchor: match.index,
          sameLine: !window.substring(0, match.index).includes('\n'),
          page: resolvePageNumber(text, idx + match.index),
          score: 0,
        };
        c.score = scoreCandidateMatch(c);
        candidates.push(c);
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return { best: candidates[0] || null, alternatives: candidates };
}

function confidenceFromScore(score: number): number {
  // Map score to 0-1 confidence
  // Score ~130 (same line, close) → 0.95
  // Score ~100 (next line, close) → 0.85
  // Score ~60 (far away) → 0.60
  if (score >= 120) return 0.95;
  if (score >= 100) return 0.90;
  if (score >= 80) return 0.80;
  if (score >= 60) return 0.70;
  return 0.50;
}

function extractField(
  text: string,
  def: FieldDef,
): { value: string; evidence: FieldEvidence; alternatives: FieldCandidate[] } | null {
  const pattern = def.bareCurrency ? CURRENCY_BARE : def.pattern;
  const { best, alternatives } = extractByAnchor(text, def.anchors, pattern, def.searchWindow ?? 200);

  if (!best) return null;

  const confidence = confidenceFromScore(best.score);

  return {
    value: best.value,
    evidence: {
      sourceText: best.value,
      sourcePage: best.page,
      method: 'anchor',
      confidence,
    },
    alternatives: alternatives.map((c) => ({
      value: c.value,
      evidence: {
        sourceText: c.value,
        sourcePage: c.page,
        method: 'anchor' as const,
        confidence: confidenceFromScore(c.score),
      },
      score: c.score,
    })),
  };
}

// ─── Bank Statement Fields ──────────────────────────────────────────────────

const BANK_STATEMENT_FIELDS: Record<string, FieldDef> = {
  accountNumber: {
    anchors: ['account number', 'account no', 'acct #', 'acct no', 'account #'],
    pattern: ACCOUNT_NUM,
    searchWindow: 150,
  },
  statementPeriodStart: {
    anchors: ['statement period', 'period beginning', 'from', 'period start', 'beginning'],
    pattern: DATE_PATTERN,
    searchWindow: 150,
  },
  statementPeriodEnd: {
    anchors: ['through', 'period ending', 'to', 'period end', 'ending date'],
    pattern: DATE_PATTERN,
    searchWindow: 150,
  },
  openingBalance: {
    anchors: ['opening balance', 'beginning balance', 'previous balance', 'balance forward'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  closingBalance: {
    anchors: ['closing balance', 'ending balance', 'new balance', 'current balance'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  totalDeposits: {
    anchors: ['total deposits', 'total credits', 'deposits and additions', 'total additions'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  totalWithdrawals: {
    anchors: ['total withdrawals', 'total debits', 'checks and debits', 'total subtractions'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
};

// Also try bare currency for bank balances (many statements omit $)
const BANK_STATEMENT_BARE_FIELDS = toBareFields(BANK_STATEMENT_FIELDS, [
  'openingBalance', 'closingBalance', 'totalDeposits', 'totalWithdrawals',
]);

// ─── Loan Statement Fields ──────────────────────────────────────────────────

const LOAN_STATEMENT_FIELDS: Record<string, FieldDef> = {
  loanNumber: {
    anchors: ['loan number', 'loan no', 'account number', 'loan #'],
    pattern: ACCOUNT_NUM,
    searchWindow: 150,
  },
  paymentDueDate: {
    anchors: ['payment due date', 'due date', 'next payment', 'payment due'],
    pattern: DATE_PATTERN,
    searchWindow: 150,
  },
  maturityDate: {
    anchors: ['maturity date', 'maturity', 'loan maturity'],
    pattern: DATE_PATTERN,
    searchWindow: 150,
  },
  statementClosingDate: {
    anchors: ['statement date', 'closing date', 'statement closing', 'as of'],
    pattern: DATE_PATTERN,
    searchWindow: 150,
  },
  amountDue: {
    anchors: ['amount due', 'total due', 'payment amount', 'total payment'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  currentBalance: {
    anchors: ['current balance', 'principal balance', 'outstanding balance', 'current principal'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  previousBalance: {
    anchors: ['previous balance', 'prior balance', 'beginning balance'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  principalDue: {
    anchors: ['principal due', 'principal payment', 'principal amount'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  interestDue: {
    anchors: ['interest due', 'interest payment', 'interest amount', 'interest charge'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  lateFees: {
    anchors: ['late fee', 'late charge', 'penalty', 'late fees'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
};

const LOAN_STATEMENT_BARE_FIELDS = toBareFields(LOAN_STATEMENT_FIELDS, [
  'amountDue', 'currentBalance', 'previousBalance', 'principalDue', 'interestDue', 'lateFees',
]);

// ─── Agreement Fields ────────────────────────────────────────────────────────

const AGREEMENT_FIELDS: Record<string, FieldDef> = {
  agreementType: {
    anchors: ['agreement type', 'type of agreement', 'this agreement'],
    pattern: /(?:investment|loan|bond|credit|subscription|purchase|sale)\s*agreement/i,
    searchWindow: 300,
  },
  issuer: {
    anchors: ['issuer', 'borrower', 'company', 'maker', 'the company'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.P\.|L\.L\.C\.)/,
    searchWindow: 300,
  },
  investorOrLender: {
    anchors: ['investor', 'lender', 'the lender', 'the investor', 'administrative agent'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.P\.|L\.L\.C\.|Bank|Trust)/,
    searchWindow: 300,
  },
  principalAmount: {
    anchors: ['principal amount', 'aggregate principal', 'face amount', 'commitment amount', 'loan amount'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  interestRate: {
    anchors: ['interest rate', 'rate of interest', 'annual rate', 'coupon rate', 'per annum'],
    pattern: PERCENTAGE,
    searchWindow: 200,
  },
  maturityDate: {
    anchors: ['maturity date', 'expiration date', 'termination date', 'final maturity'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  governingLaw: {
    anchors: ['governing law', 'governed by', 'laws of the state of', 'laws of'],
    pattern: /(?:State of |state of )?(?:Delaware|New York|California|Connecticut|Massachusetts|Texas|Illinois|Georgia|Florida|Nevada|Maryland|New Jersey|Pennsylvania|Virginia|Colorado)/,
    searchWindow: 200,
  },
};

const AGREEMENT_BARE_FIELDS = toBareFields(AGREEMENT_FIELDS, ['principalAmount']);

// ─── Valuation Fields ────────────────────────────────────────────────────────

const VALUATION_FIELDS: Record<string, FieldDef> = {
  assetOrFundName: {
    anchors: ['fund name', 'asset name', 'investment name', 'account name', 'fund:', 'name of fund'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:Fund|Partners|Capital|LP|L\.P\.|Trust|Portfolio)?/,
    searchWindow: 300,
  },
  valuationDate: {
    anchors: ['valuation date', 'as of', 'report date', 'statement date', 'effective date'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  nav: {
    anchors: ['net asset value', 'nav', 'total value', 'market value', 'fair value'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  costBasis: {
    anchors: ['cost basis', 'original cost', 'total cost', 'acquisition cost', 'contributed capital'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  irr: {
    anchors: ['irr', 'internal rate of return', 'annualized return', 'net irr', 'gross irr'],
    pattern: PERCENTAGE,
    searchWindow: 200,
  },
  moic: {
    anchors: ['moic', 'multiple', 'total value to paid-in', 'tvpi', 'multiple of invested capital'],
    pattern: /\d+\.\d+x?/,
    searchWindow: 200,
  },
  unrealizedGainLoss: {
    anchors: ['unrealized gain', 'unrealized loss', 'unrealized gain/loss', 'unrealized'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  pricePerUnit: {
    anchors: ['price per unit', 'nav per unit', 'nav per share', 'price per share'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
};

const VALUATION_BARE_FIELDS = toBareFields(VALUATION_FIELDS, [
  'nav', 'costBasis', 'unrealizedGainLoss', 'pricePerUnit',
]);

// ─── Promissory Note Fields ──────────────────────────────────────────────────

const PN_ENTITY_TYPE_PATTERN = /(?:Delaware|New York|California|Connecticut|Massachusetts|Texas|Illinois|Georgia|Florida|Nevada|Maryland|New Jersey|Pennsylvania|Virginia|Colorado)\s+(?:limited liability company|LLC|L\.L\.C\.|limited partnership|LP|L\.P\.|corporation|Corp|Inc|Trust)/i;

const PN_JURISDICTION_PATTERN = /(?:State of |state of )?(?:Delaware|New York|California|Connecticut|Massachusetts|Texas|Illinois|Georgia|Florida|Nevada|Maryland|New Jersey|Pennsylvania|Virginia|Colorado)/;

const PN_DAYS_PATTERN = /\d+\s*(?:business\s+)?days?/i;

const PROMISSORY_NOTE_FIELDS: Record<string, FieldDef> = {
  // Section 2: Parties
  borrowerLegalName: {
    anchors: ['borrower', 'maker', 'undersigned', 'promisor', 'the maker', 'the borrower'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.P\.|L\.L\.C\.)?/,
    searchWindow: 300,
  },
  borrowerEntityType: {
    anchors: ['borrower', 'maker', 'the maker', 'the borrower'],
    pattern: PN_ENTITY_TYPE_PATTERN,
    searchWindow: 400,
  },
  lenderLegalName: {
    anchors: ['lender', 'payee', 'holder', 'to the order of', 'the lender', 'the payee'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.P\.|L\.L\.C\.|Bank|Trust)?/,
    searchWindow: 300,
  },
  lenderEntityType: {
    anchors: ['lender', 'payee', 'the lender', 'the payee'],
    pattern: PN_ENTITY_TYPE_PATTERN,
    searchWindow: 400,
  },
  // Section 3: Principal & Interest Terms
  principalAmount: {
    anchors: ['principal amount', 'principal sum', 'face amount', 'for value received', 'in the amount of'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  initialInterestRate: {
    anchors: ['interest rate', 'rate of interest', 'annual rate', 'per annum', 'interest at', 'bears interest'],
    pattern: PERCENTAGE,
    searchWindow: 200,
  },
  defaultInterestRateFirstTier: {
    anchors: ['default rate', 'default interest rate', 'upon default', 'rate of default interest'],
    pattern: PERCENTAGE,
    searchWindow: 200,
  },
  defaultInterestRateSecondTier: {
    anchors: ['second tier', 'additional default rate', 'further default rate'],
    pattern: PERCENTAGE,
    searchWindow: 200,
  },
  currency: {
    anchors: ['denominated in', 'payable in', 'currency', 'in lawful money', 'lawful currency'],
    pattern: /(?:USD|EUR|GBP|CAD|AUD|CHF|JPY|United States Dollars|U\.S\. Dollars|lawful money of the United States)/i,
    searchWindow: 200,
  },
  dayCountConvention: {
    anchors: ['day count', 'calculated on the basis', 'based on a year of', 'per annum basis'],
    pattern: /(?:360|365|Actual)\s*\/\s*(?:360|365|Actual)|(?:30|Actual)\s*\/\s*(?:360|365)/i,
    searchWindow: 200,
  },
  interestPaymentTiming: {
    anchors: ['interest shall be paid', 'interest payable', 'interest due', 'interest payments'],
    pattern: /(?:monthly|quarterly|semi-annually|semiannually|annually|at maturity|on demand|upon maturity)/i,
    searchWindow: 200,
  },
  // Section 4: Maturity & Repayment
  maturityDate: {
    anchors: ['maturity date', 'due date', 'due and payable on', 'payable on', 'matures on'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  prepaymentNoticePeriod: {
    anchors: ['prepayment notice', 'prior written notice', 'notice of prepayment'],
    pattern: PN_DAYS_PATTERN,
    searchWindow: 200,
  },
  // Section 1: Document Metadata
  effectiveDate: {
    anchors: ['effective date', 'dated as of', 'date of note', 'dated:', 'as of', 'made as of'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  // Section 6: Security & Collateral
  securedUnsecuredStatus: {
    anchors: ['secured', 'unsecured', 'security interest', 'collateral'],
    pattern: /(?:secured|unsecured)/i,
    searchWindow: 200,
  },
  // Section 7: Events of Default
  curePeriod: {
    anchors: ['cure period', 'grace period', 'cure such default', 'cure such failure'],
    pattern: PN_DAYS_PATTERN,
    searchWindow: 200,
  },
  // Section 12: Legal & Procedural
  governingLaw: {
    anchors: ['governing law', 'governed by', 'laws of the state of', 'laws of'],
    pattern: PN_JURISDICTION_PATTERN,
    searchWindow: 200,
  },
  juryTrialWaiver: {
    anchors: ['jury trial', 'trial by jury', 'waiver of jury'],
    pattern: /(?:waive|waived|waives|irrevocably waive)/i,
    searchWindow: 200,
  },
};

const PROMISSORY_NOTE_BARE_FIELDS = toBareFields(PROMISSORY_NOTE_FIELDS, ['principalAmount']);

// ─── Unit Purchase Agreement Fields ──────────────────────────────────────────

const UPA_FIELDS: Record<string, FieldDef> = {
  buyer: {
    anchors: ['buyer', 'purchaser', 'acquiring party', 'the buyer', 'the purchaser'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.P\.|L\.L\.C\.)?/,
    searchWindow: 300,
  },
  seller: {
    anchors: ['seller', 'selling party', 'transferor', 'the seller'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.P\.|L\.L\.C\.)?/,
    searchWindow: 300,
  },
  entityName: {
    anchors: ['entity name', 'company name', 'the company', 'target entity'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.P\.|L\.L\.C\.)/,
    searchWindow: 300,
  },
  totalPurchasePrice: {
    anchors: ['purchase price', 'total consideration', 'aggregate consideration', 'total purchase price'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  closingDate: {
    anchors: ['closing date', 'closing shall occur', 'settlement date', 'closing on'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  effectiveDate: {
    anchors: ['effective date', 'dated as of', 'effective as of', 'entered into as of'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  governingLaw: {
    anchors: ['governing law', 'governed by', 'laws of the state of', 'laws of'],
    pattern: /(?:State of |state of )?(?:Delaware|New York|California|Connecticut|Massachusetts|Texas|Illinois|Georgia|Florida|Nevada|Maryland|New Jersey|Pennsylvania|Virginia|Colorado)/,
    searchWindow: 200,
  },
};

const UPA_BARE_FIELDS = toBareFields(UPA_FIELDS, ['totalPurchasePrice']);

// ─── LPA Fields (structured/numeric fields with reliable anchor patterns) ─────

const ENTITY_TYPE_PATTERN = /(?:Delaware|New York|California|Connecticut|Massachusetts|Texas|Illinois|Georgia|Florida|Nevada|Maryland|New Jersey|Pennsylvania|Virginia|Colorado)\s+(?:limited partnership|limited liability company|LLC|L\.L\.C\.|corporation|Corp|Inc)/i;

const JURISDICTION_PATTERN = /(?:State of |state of )?(?:Delaware|New York|California|Connecticut|Massachusetts|Texas|Illinois|Georgia|Florida|Nevada|Maryland|New Jersey|Pennsylvania|Virginia|Colorado)/;

const LPA_FIELDS: Record<string, FieldDef> = {
  // --- Group A: Identity & Structure ---
  fundName: {
    anchors: ['fund name', 'name of the fund', 'the fund', 'the partnership'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,100}(?:Fund|Partners|Capital|LP|L\.P\.)/,
    searchWindow: 400,
  },
  entityType: {
    anchors: ['formed as a', 'organized as a', 'formed under', 'is a'],
    pattern: ENTITY_TYPE_PATTERN,
    searchWindow: 300,
  },
  executionDate: {
    anchors: ['dated as of', 'effective as of', 'executed as of', 'entered into as of', 'dated:'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  formationDate: {
    anchors: ['date of formation', 'formed on', 'formation date', 'date the partnership was formed'],
    pattern: DATE_PATTERN,
    searchWindow: 200,
  },
  jurisdictionOfFormation: {
    anchors: ['formed under the laws of', 'organized under', 'jurisdiction of formation', 'laws of the state of'],
    pattern: JURISDICTION_PATTERN,
    searchWindow: 200,
  },
  gpName: {
    anchors: ['general partner', 'the gp', 'general partner name', 'gp:'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|GP|L\.L\.C\.)/,
    searchWindow: 300,
  },
  gpEntityType: {
    anchors: ['general partner', 'the gp'],
    pattern: ENTITY_TYPE_PATTERN,
    searchWindow: 400,
  },
  gpCapitalCommitmentPctReq: {
    anchors: ['general partner', 'gp capital commitment', 'gp commitment', 'gp shall commit'],
    pattern: PERCENTAGE,
    searchWindow: 300,
  },
  investmentManagerName: {
    anchors: ['investment manager', 'investment adviser', 'the manager', 'the adviser', 'advisory agreement'],
    pattern: /[A-Z][A-Za-z\s,.'&-]{5,80}(?:LLC|Inc|Corp|LP|Ltd|L\.L\.C\.|Advisors|Management)/,
    searchWindow: 300,
  },
  aggregateCapitalCommitments: {
    anchors: ['aggregate capital commitments', 'total commitments', 'aggregate commitments', 'total capital commitments'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  // --- Group B: Economics ---
  managementFeeRate: {
    anchors: ['management fee', 'advisory fee', 'annual management fee', 'management fee rate'],
    pattern: PERCENTAGE,
    searchWindow: 200,
  },
  tier2PreferredReturnRate: {
    anchors: ['preferred return', 'hurdle rate', 'preferred return rate'],
    pattern: PERCENTAGE,
    searchWindow: 200,
  },
  tier3CatchUpSplit: {
    anchors: ['catch-up', 'catch up', 'general partner catch'],
    pattern: PERCENTAGE,
    searchWindow: 300,
  },
  tier4CarriedInterestSplit: {
    anchors: ['carried interest', 'carry', 'incentive allocation'],
    pattern: PERCENTAGE,
    searchWindow: 300,
  },
  followOnInvestmentCap: {
    anchors: ['follow-on investment', 'follow on investment', 'follow-on cap', 'follow-on'],
    pattern: PERCENTAGE,
    searchWindow: 300,
  },
  reinvestmentAllowanceCap: {
    anchors: ['reinvestment', 'reinvestment allowance', 'recycling', 'reinvest'],
    pattern: PERCENTAGE,
    searchWindow: 300,
  },
  coInvestmentPercentage: {
    anchors: ['co-investment', 'co-invest', 'coinvestment', 'co invest'],
    pattern: PERCENTAGE,
    searchWindow: 300,
  },
  // --- Group C: Operations ---
  creditFacilityCap: {
    anchors: ['credit facility', 'subscription facility', 'credit line', 'borrowing'],
    pattern: PERCENTAGE,
    searchWindow: 300,
  },
  // --- Group D: Governance & Legal ---
  fiscalYear: {
    anchors: ['fiscal year', 'fiscal year end', 'taxable year'],
    pattern: /(?:calendar year|December 31|March 31|June 30|September 30)/i,
    searchWindow: 200,
  },
  governingLaw: {
    anchors: ['governing law', 'governed by', 'laws of the state of'],
    pattern: JURISDICTION_PATTERN,
    searchWindow: 200,
  },
};

const LPA_BARE_FIELDS = toBareFields(LPA_FIELDS, ['aggregateCapitalCommitments']);

// ─── Schedule K-1 Fields ────────────────────────────────────────────────────

const K1_FIELDS: Record<string, FieldDef> = {
  partnershipEin: {
    anchors: [
      'employer identification number',
      "partnership's employer identification number",
      "partnership's ein",
      'ein',
      'a employer',
      'a partnership',
      'part i',
      'line a',
    ],
    pattern: EIN_PATTERN,
    searchWindow: 300,
  },
  partnerTin: {
    anchors: ["partner's identifying number", "partner's tin", "partner's ssn", 'e partner'],
    pattern: SSN_PATTERN,
    searchWindow: 200,
  },
  profitBeginning: {
    anchors: ['profit beginning', 'profit % beginning', 'j profit beginning'],
    pattern: PERCENTAGE,
    searchWindow: 150,
  },
  profitEnding: {
    anchors: ['profit ending', 'profit % ending', 'j profit ending'],
    pattern: PERCENTAGE,
    searchWindow: 150,
  },
  lossBeginning: {
    anchors: ['loss beginning', 'loss % beginning', 'j loss beginning'],
    pattern: PERCENTAGE,
    searchWindow: 150,
  },
  lossEnding: {
    anchors: ['loss ending', 'loss % ending', 'j loss ending'],
    pattern: PERCENTAGE,
    searchWindow: 150,
  },
  capitalShareBeginning: {
    anchors: ['capital beginning', 'capital % beginning', 'j capital beginning'],
    pattern: PERCENTAGE,
    searchWindow: 150,
  },
  capitalShareEnding: {
    anchors: ['capital ending', 'capital % ending', 'j capital ending'],
    pattern: PERCENTAGE,
    searchWindow: 150,
  },
  // Capital account fields
  beginningCapitalAccount: {
    anchors: ['beginning capital account', 'beginning capital', 'l beginning'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  capitalContributed: {
    anchors: ['capital contributed', 'contributions during', 'l capital contributed'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  currentYearNetIncome: {
    anchors: ['current year net income', 'current year increase', 'l current year'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  withdrawalsAndDistributions: {
    anchors: ['withdrawals', 'distributions', 'l withdrawals'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  endingCapitalAccount: {
    anchors: ['ending capital account', 'ending capital', 'l ending'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  // Box fields (Part III)
  box1OrdinaryBusinessIncome: {
    anchors: ['box 1', 'ordinary business income', '1 ordinary business'],
    pattern: CURRENCY_STRICT,
    searchWindow: 200,
  },
  box5InterestIncome: {
    anchors: ['box 5', '5 interest income', 'interest income'],
    pattern: CURRENCY_STRICT,
    searchWindow: 150,
  },
  box19Distributions: {
    anchors: ['box 19', '19 distributions', 'distributions'],
    pattern: CURRENCY_STRICT,
    searchWindow: 150,
  },
};

const K1_BARE_FIELDS = toBareFields(K1_FIELDS, [
  'beginningCapitalAccount', 'capitalContributed', 'currentYearNetIncome',
  'withdrawalsAndDistributions', 'endingCapitalAccount',
  'box1OrdinaryBusinessIncome', 'box5InterestIncome', 'box19Distributions',
]);

// ─── Per-Type Extractors ────────────────────────────────────────────────────

function extractForType(
  text: string,
  primaryFields: Record<string, FieldDef>,
  bareFields: Record<string, FieldDef>,
): DeterministicResult {
  const fields: Record<string, string> = {};
  const evidence: Record<string, FieldEvidence> = {};
  const alternatives: Record<string, FieldCandidate[]> = {};

  // Try strict patterns first
  for (const [key, def] of Object.entries(primaryFields)) {
    const result = extractField(text, def);
    if (result) {
      fields[key] = result.value;
      evidence[key] = result.evidence;
      alternatives[key] = result.alternatives;
    }
  }

  // For fields not found with strict patterns, try bare currency
  for (const [key, def] of Object.entries(bareFields)) {
    if (fields[key]) continue; // Already found with strict pattern
    const result = extractField(text, def);
    if (result) {
      // Lower confidence for bare currency matches
      result.evidence.confidence = Math.min(result.evidence.confidence, 0.80);
      fields[key] = result.value;
      evidence[key] = result.evidence;
      alternatives[key] = result.alternatives;
    }
  }

  return { fields, evidence, alternatives };
}

// ─── Main Entry Point ───────────────────────────────────────────────────────

/**
 * Run deterministic (regex/anchor-based) extraction for a document.
 * Returns extracted fields with evidence and alternatives for debugging.
 * Supports all 8 document types.
 */
export function extractDeterministic(
  text: string,
  documentType: DocumentType
): DeterministicResult {
  switch (documentType) {
    case 'bank-statement':
      return extractForType(text, BANK_STATEMENT_FIELDS, BANK_STATEMENT_BARE_FIELDS);
    case 'loan-statement':
      return extractForType(text, LOAN_STATEMENT_FIELDS, LOAN_STATEMENT_BARE_FIELDS);
    case 'schedule-k1':
      return extractForType(text, K1_FIELDS, K1_BARE_FIELDS);
    case 'agreement':
      return extractForType(text, AGREEMENT_FIELDS, AGREEMENT_BARE_FIELDS);
    case 'valuation':
      return extractForType(text, VALUATION_FIELDS, VALUATION_BARE_FIELDS);
    case 'promissory-note':
      return extractForType(text, PROMISSORY_NOTE_FIELDS, PROMISSORY_NOTE_BARE_FIELDS);
    case 'unit-purchase-agreement':
      return extractForType(text, UPA_FIELDS, UPA_BARE_FIELDS);
    case 'lpa':
      return extractForType(text, LPA_FIELDS, LPA_BARE_FIELDS);
    default:
      return { fields: {}, evidence: {}, alternatives: {} };
  }
}

// ─── Deterministic Document Type Classifier ──────────────────────────────────

/**
 * Classify document type using keyword signals in extracted text.
 * Analyzes the first ~5000 chars for type-specific signals.
 * Returns null if no confident classification can be made (fall back to AI).
 */
export function classifyDocumentDeterministic(text: string): DocumentType | null {
  const lower = text.toLowerCase().substring(0, 5000);

  // Schedule K-1: most distinctive keywords
  if (/schedule\s*k-?1|form\s*1065|partner.*identifying\s*number|ordinary business income/i.test(lower)) {
    return 'schedule-k1';
  }

  // Expense report (Concur)
  const expenseSignals = ['expense report', 'report total', 'expense type', 'payment type', 'concur', 'out of pocket', 'company card', 'receipt'];
  if (expenseSignals.filter(s => lower.includes(s)).length >= 2) return 'expense-report';

  // Bank statement
  const bankSignals = ['opening balance', 'closing balance', 'total deposits', 'total withdrawals', 'statement period', 'total credits', 'total debits'];
  if (bankSignals.filter(s => lower.includes(s)).length >= 2) return 'bank-statement';

  // Loan statement
  const loanSignals = ['loan number', 'principal due', 'interest due', 'maturity date', 'payment due date', 'outstanding balance', 'current balance', 'loan statement'];
  if (loanSignals.filter(s => lower.includes(s)).length >= 2) return 'loan-statement';

  // LPA
  const lpaSignals = ['limited partnership agreement', 'general partner', 'capital commitment', 'limited partner', 'capital contribution', 'distribution waterfall', 'carried interest'];
  if (lpaSignals.filter(s => lower.includes(s)).length >= 2) return 'lpa';

  // Promissory note
  if (/promissory\s*note|promises?\s*to\s*pay/i.test(lower)) return 'promissory-note';

  // Unit purchase agreement
  if (/unit\s*purchase\s*agreement|purchase.*agreement.*unit/i.test(lower)) return 'unit-purchase-agreement';

  // Valuation
  const valSignals = ['net asset value', 'nav', 'valuation date', 'unrealized gain', 'cost basis', 'irr', 'moic', 'fair market value'];
  if (valSignals.filter(s => lower.includes(s)).length >= 2) return 'valuation';

  // Agreement (generic — check last as it's the broadest)
  if (/(?:investment|loan|bond|credit|subscription)\s*agreement/i.test(lower)) return 'agreement';

  return null;
}
