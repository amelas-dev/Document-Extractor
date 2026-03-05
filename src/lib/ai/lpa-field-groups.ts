import Anthropic from '@anthropic-ai/sdk';
import { DocumentType, ExtractionResult, CitationMap, LimitedPartnerCitations } from '../types/documents';

/**
 * LPA field groups for parallel extraction. Each group covers thematically
 * related sections of the Limited Partnership Agreement.
 */

export interface LpaFieldGroup {
  name: string;
  fields: Record<string, string>; // field key → description
}

// Group A: Sections 1-3 — Fund Metadata, Parties, Capital Structure
const GROUP_A: LpaFieldGroup = {
  name: 'Identity & Structure',
  fields: {
    fundName: 'Name of the fund',
    legalName: 'Full legal name of the partnership entity',
    entityType: 'Legal entity type (e.g., Delaware limited partnership)',
    agreementType: 'Type of agreement (e.g., Amended and Restated LPA)',
    executionDate: 'Date the agreement was executed/signed',
    formationDate: 'Date the partnership was formed',
    certificateFilingDate: 'Date the certificate of limited partnership was filed',
    jurisdictionOfFormation: 'Jurisdiction where the partnership was formed',
    securitiesActRef: 'Reference to Securities Act of 1933 provisions cited',
    advisersActRef: 'Reference to Investment Advisers Act of 1940 provisions cited',
    investment1940ActRef: 'Reference to Investment Company Act of 1940 provisions cited',
    erisaRef: 'Reference to ERISA provisions cited',
    communicationsActRef: 'Reference to Communications Act provisions cited',
    delawareActRef: 'Reference to Delaware Act or equivalent state act cited',
    gpName: 'Name of the General Partner entity',
    gpEntityType: 'Entity type of the General Partner',
    gpJurisdiction: 'Jurisdiction of organization of the GP',
    gpCapitalCommitmentPctReq: 'GP capital commitment % requirement',
    gpDeemedContributionPct: 'GP deemed contribution % (e.g., 80% deemed / 20% cash)',
    gpRemovalPriceFormula: 'Formula for GP removal price',
    gpClawbackTerms: 'Summary of GP clawback obligations',
    investmentManagerName: 'Name of the Investment Manager entity',
    investmentManagerEntityType: 'Entity type of the Investment Manager',
    advisoryAgreementRef: 'Reference to the Advisory Agreement (e.g., Annex B)',
    initialLimitedPartnerName: 'Name of the Initial Limited Partner',
    initialLpWithdrawalTerms: 'Terms under which the Initial LP may withdraw',
    aggregateCapitalCommitments: 'Total aggregate capital commitments with currency',
    commitmentPeriod: 'Commitment period (e.g., Closing Date to Expiration Date)',
    finalPermittedClosingDate: 'Last date for additional closings',
    fundTermStructure: 'Fund term with extensions (e.g., 10 years + 3 one-year extensions)',
    fullInvestmentThreshold: 'Full investment threshold (e.g., ≥80% drawn or reserved)',
    followOnInvestmentCap: 'Follow-on investment cap post-expiration (e.g., 35%)',
    aggregateCommitmentCap: 'Aggregate commitment cap without LPAC approval',
  },
};

// Group B: Sections 4-5 — Capital Contributions, Distribution Waterfall
const GROUP_B: LpaFieldGroup = {
  name: 'Economics',
  fields: {
    contributionPortfolioInvestments: 'Capital call provisions for portfolio investments',
    contributionFollowOn: 'Capital call provisions for follow-on investments',
    contributionManagementFee: 'Capital call provisions for management fee',
    contributionOrgExpenses: 'Capital call provisions for organizational expenses',
    contributionPartnershipExpenses: 'Capital call provisions for partnership expenses',
    contributionGuarantees: 'Capital call provisions for guarantee obligations',
    contributionCreditFacility: 'Capital call provisions for credit facility obligations',
    paymentNoticeDays: 'Minimum days notice for capital calls (e.g., 10 business days)',
    referenceRateDefinition: 'Definition of reference rate (e.g., Prime Rate, SOFR)',
    additionalAmountFormula: 'Additional amount formula (e.g., Reference Rate + 2%)',
    proRataShareBasis: 'Basis for pro rata share calculation',
    prePaymentAccountProvisions: 'Pre-payment account provisions',
    tier1ReturnOfCapital: 'Tier 1 — return of contributed capital',
    tier1RealizedCapital: 'Tier 1 — realized capital definition',
    tier1WritedownShare: 'Tier 1 — writedown share allocation',
    tier1RealizedCosts: 'Tier 1 — realized costs treatment',
    tier2PreferredReturnRate: 'Tier 2 — preferred return rate (e.g., 8% IRR compounded annually)',
    tier3CatchUpSplit: 'Tier 3 — catch-up split (e.g., 80% GP / 20% LP until GP = 20% of profits)',
    tier4CarriedInterestSplit: 'Tier 4 — carried interest split (e.g., 80% LP / 20% GP)',
    carriedInterestDefinition: 'Full definition of carried interest',
    distributionTimingRule: 'Distribution timing rule (e.g., 60-day rule)',
    tempInvestmentProceedsTreatment: 'Treatment of temporary investment proceeds',
    bridgeFinancingTreatment: 'Treatment of bridge financing in waterfall',
    reinvestmentAllowanceCap: 'Reinvestment allowance cap (e.g., 120%)',
  },
};

// Group C: Sections 6-10 — Fees, Borrowing, Key Person, Clawback, Transfer
const GROUP_C: LpaFieldGroup = {
  name: 'Operations',
  fields: {
    managementFeeRate: 'Management fee rate (per Advisory Agreement)',
    managementFeePaymentDates: 'Management fee payment dates (e.g., quarterly)',
    orgExpensesDefinition: 'Definition and cap on organizational expenses',
    partnershipExpensesDefinition: 'Definition of partnership expenses',
    dealFeesOffsetTreatment: 'Deal fees offset treatment',
    placementFeesTreatment: 'Placement fees treatment',
    expenseAllocationMechanics: 'Expense allocation mechanics',
    creditFacilityCap: 'Credit facility cap (e.g., lesser of 15% of commitments or Unpaid Capital)',
    guaranteeConditions: 'Conditions for partnership guarantees',
    pledgeRights: 'Rights and restrictions on pledging interests',
    erisaCapitalCallAccommodation: 'ERISA capital call accommodation provisions',
    designatedPersons: 'Names of designated key persons',
    keyPersonEventTrigger: 'Key person event trigger definition',
    suspensionPeriod: 'Suspension period duration (e.g., 90 days)',
    followOnCapDuringSuspension: 'Follow-on cap during suspension (e.g., 25%)',
    commitmentPeriodTermination: 'Commitment period termination mechanics',
    finalClawbackAmount: 'Final clawback amount definition',
    interimClawbackAmount: 'Interim clawback amount definition',
    clawbackDeterminationDate: 'Clawback determination date',
    clawbackGuarantees: 'Clawback guarantees (e.g., personal guarantees, escrow)',
    afterTaxAmountDefinition: 'After-tax amount definition for clawback',
    givebackPortfolioRelated: 'Giveback obligations — portfolio investment related',
    givebackOther: 'Giveback obligations — other (e.g., indemnification)',
    defaultingLpDefinition: 'Definition of defaulting limited partner',
    defaultedAmount: 'How defaulted amount is calculated',
    defaultedCapitalCommitment: 'Treatment of defaulted capital commitment',
    assignmentRules: 'Assignment and transfer rules for LP interests',
    requiredWithdrawals: 'Conditions for required LP withdrawals',
    planAssetsCompliance: 'Plan assets compliance provisions',
    privateFoundationRules: 'Private foundation rules and restrictions',
  },
};

// Group D: Sections 11-14 — Tax, Governance, Investment, Legal
const GROUP_D: LpaFieldGroup = {
  name: 'Governance & Legal',
  fields: {
    fiscalYear: 'Fiscal year (e.g., calendar year)',
    capitalAccountRules: 'Capital account maintenance rules',
    profitLossAllocation: 'Profit and loss allocation methodology',
    section704bCompliance: 'Section 704(b) compliance status',
    withholdingPaymentProvisions: 'Withholding payment provisions',
    partnershipRepresentative: 'Partnership representative designation',
    imputedUnderpaymentAmount: 'Imputed underpayment amount provisions',
    lpAdvisoryCommittee: 'LP Advisory Committee composition and powers',
    majorityInInterestDefinition: 'Majority in Interest definition',
    amendmentThresholds: 'Amendment voting thresholds',
    requiredInterestDefinition: 'Required Interest definition',
    votingBasis: 'Voting basis (e.g., Capital Commitments)',
    affiliatedInvestorVotingExclusions: 'Affiliated investor voting exclusions',
    investmentGuidelines: 'Investment guidelines summary (from Annex A)',
    eligibleInvestments: 'Eligible investments definition',
    coInvestmentPercentage: 'Co-investment percentage (e.g., 0–5%)',
    permanentInvestmentsDefinition: 'Permanent investments definition',
    bridgeFinancingDefinition: 'Bridge financing definition',
    mediaCompanyRestrictions: 'Media company investment restrictions',
    erisaCovenants: 'ERISA covenants',
    ubtiEciBlockerStructure: 'UBTI/ECI blocker structure description',
    governingLaw: 'Governing law (e.g., Delaware)',
    jurisdictionVenue: 'Jurisdiction and venue for disputes',
    confidentialityClause: 'Confidentiality clause summary',
    indemnificationTerms: 'Indemnification terms summary',
    limitationOfLiability: 'Limitation of liability standard',
    willfulBreachDefinition: 'Willful breach definition',
  },
};

export const LPA_GROUPS = [GROUP_A, GROUP_B, GROUP_C, GROUP_D] as const;

// --- System prompt for data-only group extraction (no citations) ---

const LPA_GROUP_SYSTEM_PROMPT = `You are a financial document data extraction specialist for Limited Partnership Agreements.

Extract the requested fields from this LPA document.

Rules:
- If a field cannot be determined from the document, use "N/A"
- For monetary amounts, include the currency symbol and number (e.g., "$1,000,000")
- For percentages, include the % sign (e.g., "2.0%")
- For dates, use the format shown in the document or ISO format (YYYY-MM-DD)
- For statutory references, quote exact section numbers (e.g., "Section 3.2(a)")
- For formula-based fields, describe the formula or reference the agreement section

Respond with ONLY a fenced JSON block — no preamble, no commentary.`;

const LPA_LP_SYSTEM_PROMPT = `You are a financial document data extraction specialist for Limited Partnership Agreements.

Extract the limited partners from this LPA document's schedule of partners.

Rules:
- Extract one entry per LP found in the schedule/exhibit
- For Y/N classification fields (lpIsErisa, etc.), return "Yes" or "No"
- If a field cannot be determined, use "N/A"
- For monetary amounts, include the currency symbol and number

Respond with ONLY a fenced JSON block — no preamble, no commentary.`;

// --- Prompt builders ---

export function buildGroupPrompt(group: LpaFieldGroup): string {
  const fieldLines = Object.entries(group.fields)
    .map(([key, desc]) => `  "${key}": "${desc}"`)
    .join(',\n');

  return `Extract the following fields from this LPA document.

## Fields to Extract (${group.name})

{
${fieldLines}
}

## Response Format

\`\`\`json
{
  "data": {
    // extracted fields
  }
}
\`\`\``;
}

export function buildLimitedPartnersPrompt(): string {
  return `Extract all limited partners from this LPA document's schedule of partners/investors.

## Fields per Limited Partner

{
  "lpName": "Name of the limited partner",
  "lpAddress": "Address of the limited partner",
  "lpCapitalCommitment": "Capital commitment amount with currency",
  "lpUnpaidCapitalCommitment": "Unpaid capital commitment with currency",
  "lpPercentageInterest": "Percentage interest in the partnership",
  "lpIsErisa": "Yes/No — ERISA plan investor",
  "lpIsTaxExempt": "Yes/No — Tax-exempt entity",
  "lpIsNonUs": "Yes/No — Non-U.S. person",
  "lpUbtiBlockerElection": "Yes/No — UBTI blocker election",
  "lpEciBlockerElection": "Yes/No — ECI blocker election",
  "lpIsGovernmentPlan": "Yes/No — Government plan",
  "lpIsBhcPartner": "Yes/No — BHC partner",
  "lpIsAffiliatedInvestor": "Yes/No — Affiliated investor"
}

## Response Format

\`\`\`json
{
  "data": {
    "limitedPartners": [
      { /* LP 1 fields */ },
      { /* LP 2 fields */ }
    ]
  }
}
\`\`\``;
}

// --- Parallel extraction result types ---

export interface LpaGroupResult {
  data: Record<string, unknown>;
}

export interface LpaLpResult {
  data: {
    limitedPartners: Array<Record<string, unknown>>;
  };
}

// --- Merge parallel group results into a unified extraction result ---

export function mergeLpaGroupResults(
  groupResults: LpaGroupResult[],
  lpResult: LpaLpResult | null,
): {
  documentType: DocumentType;
  data: ExtractionResult;
  citations: CitationMap | null;
  transactionCitations: null;
  limitedPartnerCitations: LimitedPartnerCitations[] | null;
  citationsFallbackNeeded: boolean;
} {
  const mergedData: Record<string, unknown> = {};

  // Merge all scalar field groups
  for (const group of groupResults) {
    for (const [key, value] of Object.entries(group.data)) {
      if (value && value !== 'N/A') {
        mergedData[key] = value;
      } else if (!(key in mergedData)) {
        mergedData[key] = value;
      }
    }
  }

  // Add limited partners from LP result
  if (lpResult?.data?.limitedPartners) {
    mergedData.limitedPartners = lpResult.data.limitedPartners;
  } else {
    mergedData.limitedPartners = [];
  }

  return {
    documentType: 'lpa' as DocumentType,
    data: mergedData as unknown as ExtractionResult,
    citations: null, // Citations are extracted separately (progressive loading)
    transactionCitations: null,
    limitedPartnerCitations: null,
    citationsFallbackNeeded: true, // Always trigger citation background fetch
  };
}

// --- Field-to-group lookup for splitting citation extraction ---

const FIELD_TO_GROUP: Record<string, number> = {};
for (let i = 0; i < LPA_GROUPS.length; i++) {
  for (const key of Object.keys(LPA_GROUPS[i].fields)) {
    FIELD_TO_GROUP[key] = i;
  }
}

/** Returns the group index (0-3) for a scalar field key, or null for LP / unknown fields. */
export function getGroupForField(fieldKey: string): number | null {
  return FIELD_TO_GROUP[fieldKey] ?? null;
}

/** Split extracted data into per-group subsets for parallel citation extraction. */
export function splitDataByGroup(data: Record<string, unknown>): {
  groups: Record<string, unknown>[];
  lpData: Array<Record<string, unknown>> | null;
} {
  const groups: Record<string, unknown>[] = [{}, {}, {}, {}];
  let lpData: Array<Record<string, unknown>> | null = null;

  for (const [key, value] of Object.entries(data)) {
    if (key === 'limitedPartners') {
      if (Array.isArray(value) && value.length > 0) {
        lpData = value as Array<Record<string, unknown>>;
      }
      continue;
    }
    if (key === 'transactions') continue;
    const groupIdx = getGroupForField(key);
    if (groupIdx !== null) {
      groups[groupIdx][key] = value;
    } else {
      // Unknown field — put in group D (Governance & Legal) as catch-all
      groups[3][key] = value;
    }
  }

  return { groups, lpData };
}

export { LPA_GROUP_SYSTEM_PROMPT, LPA_LP_SYSTEM_PROMPT };
