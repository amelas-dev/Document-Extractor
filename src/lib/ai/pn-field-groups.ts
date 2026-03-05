import { DocumentType, ExtractionResult, CitationMap } from '../types/documents';

/**
 * Promissory Note field groups for parallel extraction. Each group covers
 * thematically related sections of the Promissory Note.
 *
 * This mirrors the LPA parallel extraction pattern (lpa-field-groups.ts)
 * to avoid single-call timeouts when extracting 89 fields.
 */

export interface PnFieldGroup {
  name: string;
  fields: Record<string, string>; // field key → description
}

// Group A: Sections 1-2 — Document Metadata, Parties (22 fields)
const GROUP_A: PnFieldGroup = {
  name: 'Metadata & Parties',
  fields: {
    documentTitle: 'Title of the promissory note as stated on the document',
    documentType: 'Type of note (e.g., Senior Secured Promissory Note, Convertible Note, Demand Note)',
    internalReferenceNumber: 'Internal reference or loan number if present',
    effectiveDate: 'Date the note was executed/signed',
    governingLaw: 'Jurisdiction name governing the note (e.g., "State of Delaware")',
    relatedAgreementsReferenced: 'Other agreements referenced (e.g., Credit Agreement, Security Agreement, Purchase Agreement)',
    borrowerLegalName: 'Full legal name of the borrower/maker entity',
    borrowerEntityType: 'Entity type of the borrower (e.g., Delaware LLC, Nevada Corporation)',
    borrowerJurisdictionOfFormation: 'Jurisdiction where the borrower was formed/organized',
    borrowerAddress: 'Address of the borrower as stated in the note',
    borrowerSignatoryName: 'Name of the person who signed on behalf of the borrower',
    borrowerSignatoryTitle: 'Title of the borrower signatory (e.g., Managing Member, CEO)',
    lenderLegalName: 'Full legal name of the lender/payee entity',
    lenderEntityType: 'Entity type of the lender (e.g., Delaware LP, Trust)',
    lenderAddress: 'Address of the lender as stated in the note',
    lenderSignatoryName: 'Name of the person who signed on behalf of the lender',
    lenderSignatoryTitle: 'Title of the lender signatory',
    additionalPartyNames: 'Names of any guarantors, co-makers, or other parties',
    additionalPartyRole: 'Role of additional parties (e.g., Guarantor, Co-Maker, Agent)',
    additionalPartySignatoryName: 'Signatory name for additional parties',
    additionalPartySignatoryTitle: 'Signatory title for additional parties',
    additionalPartyAddress: 'Address of additional parties',
  },
};

// Group B: Sections 3-6 — Principal & Interest, Maturity, Use of Proceeds, Security (24 fields)
const GROUP_B: PnFieldGroup = {
  name: 'Financial Terms & Security',
  fields: {
    principalAmount: 'Principal amount with currency symbol (e.g., "$5,000,000.00")',
    currency: 'Currency of the note (e.g., "USD", "US Dollars")',
    initialInterestRate: 'Initial/stated interest rate with % sign (e.g., "8.0%")',
    defaultInterestRateFirstTier: 'Default interest rate first tier with % sign (e.g., "13.0%")',
    defaultInterestRateSecondTier: 'Default interest rate second tier if applicable with % sign',
    maxLegalInterestCapProvision: 'Maximum legal interest rate cap or usury savings clause',
    interestCalculationMethod: 'How interest is calculated (e.g., simple interest, compound annually)',
    dayCountConvention: 'Day count convention (e.g., 360/365, Actual/360, 30/360)',
    interestPaymentTiming: 'When interest is due (e.g., monthly, quarterly, at maturity, on demand)',
    postMaturityInterestTreatment: 'Treatment of interest after maturity (e.g., default rate applies)',
    maturityDate: 'Maturity date of the note',
    earlyMaturityTriggers: 'Events that trigger early maturity (e.g., change of control)',
    saleEventAccelerationClause: 'Acceleration upon sale/change of control event',
    eventOfDefaultAccelerationClause: 'Acceleration upon event of default',
    voluntaryPrepaymentPermitted: 'Whether voluntary prepayment is permitted (Yes/No/Conditional)',
    prepaymentNoticePeriod: 'Required notice period for prepayment (e.g., "30 days written notice")',
    prepaymentPremiumPenalty: 'Prepayment premium or penalty (e.g., "None", "2% of outstanding principal")',
    permittedUseCategories: 'Permitted uses of loan proceeds (e.g., working capital, acquisition financing)',
    prohibitedUseCategories: 'Prohibited uses of loan proceeds if specified',
    acquisitionTargetsReferenced: 'Specific acquisition targets or investments referenced',
    securedUnsecuredStatus: 'Whether the note is secured or unsecured',
    securityAgreementReference: 'Reference to the security agreement if secured',
    collateralReference: 'Description or reference to collateral pledged',
    obligationsSecuredDefinition: 'Definition of obligations secured by the collateral',
  },
};

// Group C: Sections 7-8 — Events of Default, Representations & Warranties (20 fields)
const GROUP_C: PnFieldGroup = {
  name: 'Default & Representations',
  fields: {
    failureToPayPrincipal: 'Failure to pay principal event of default provision',
    failureToPayInterest: 'Failure to pay interest event of default provision',
    curePeriod: 'Cure/grace period for payment defaults (e.g., "5 business days")',
    voluntaryBankruptcyTrigger: 'Voluntary bankruptcy/insolvency event of default trigger',
    involuntaryBankruptcyTrigger: 'Involuntary bankruptcy event of default trigger',
    bankruptcyCureDismissalPeriod: 'Period for involuntary bankruptcy dismissal (e.g., "60 days")',
    crossDefaultTrigger: 'Cross-default provision (default on other obligations triggers default here)',
    judgmentThresholdTrigger: 'Judgment threshold that triggers default (e.g., "judgments exceeding $100,000")',
    breachOfRepresentationsTrigger: 'Breach of representations/warranties as event of default',
    breachOfCovenantsTrigger: 'Breach of covenants as event of default',
    automaticAccelerationProvisions: 'Events triggering automatic acceleration (e.g., bankruptcy)',
    discretionaryAccelerationProvisions: 'Events triggering discretionary/optional acceleration by lender',
    collectionCostRecoveryProvision: 'Recovery of collection costs, attorneys fees upon default',
    corporateAuthorityRepresentation: 'Representation that borrower has corporate authority to enter the note',
    authorizationOfIssuanceRepresentation: 'Representation that issuance of the note has been duly authorized',
    bindingObligationRepresentation: 'Representation that the note constitutes a binding obligation',
    noOtherDebtInstrumentsRepresentation: 'Representation regarding absence of other debt instruments',
    useOfProceedsComplianceRepresentation: 'Representation that proceeds will be used in compliance with terms',
    solvencyRepresentation: 'Representation regarding solvency of the borrower',
    noFraudulentTransferRepresentation: 'Representation that the transaction is not a fraudulent transfer',
  },
};

// Group D: Sections 9-12 — Covenants, Assignment, Tax, Legal (23 fields)
const GROUP_D: PnFieldGroup = {
  name: 'Covenants & Legal',
  fields: {
    indebtednessLimitation: 'Limitation on incurrence of additional indebtedness',
    permittedIndebtednessExceptions: 'Exceptions to the indebtedness limitation (permitted indebtedness)',
    lienRestriction: 'Restriction on creation of liens/encumbrances',
    permittedLiensDefinition: 'Definition of permitted liens/exceptions to lien restriction',
    restrictedPaymentsProhibition: 'Prohibition on restricted payments (dividends, distributions)',
    assetDispositionRestriction: 'Restriction on disposition/sale of assets',
    covenantDuration: 'Duration/survival period of covenants',
    borrowerAssignmentRestriction: 'Restriction on borrower assigning the note',
    lenderAssignmentRights: 'Lender rights to assign or transfer the note',
    successorsAndAssignsClause: 'Successors and assigns binding clause',
    taxClassificationTreatment: 'Tax classification treatment of the note (e.g., treated as debt for tax purposes)',
    reportingConsistencyObligation: 'Obligation to report consistently with the note characterization',
    waiverOfNoticeProvisions: 'Waiver of presentment, demand, notice of dishonor, protest',
    amendmentRequirements: 'Requirements for amending the note (e.g., written consent of both parties)',
    waiverRequirements: 'Requirements for waiver of any provision',
    expenseReimbursementClause: 'Expense reimbursement/indemnification clause',
    governingLawClause: 'Full governing law clause text',
    jurisdictionClause: 'Jurisdiction/submission to jurisdiction clause',
    venueClause: 'Venue clause for legal proceedings',
    serviceOfProcessProvision: 'Service of process provision',
    juryTrialWaiver: 'Waiver of jury trial provision (Yes/No + details)',
    noticeMechanics: 'Notice mechanics (how notices are delivered, addresses, effective dates)',
    entireAgreementClause: 'Entire agreement/integration clause',
  },
};

export const PN_GROUPS = [GROUP_A, GROUP_B, GROUP_C, GROUP_D] as const;

// --- System prompt for data-only group extraction (no citations) ---

const PN_GROUP_SYSTEM_PROMPT = `You are a legal document data extraction specialist for Promissory Notes and debt instruments.

Extract the requested fields from this Promissory Note document.

Rules:
- If a field cannot be determined from the document, use "N/A"
- For monetary amounts, include the currency symbol and number (e.g., "$5,000,000.00")
- For percentages, include the % sign (e.g., "8.0%")
- For dates, use the format shown in the document or ISO format (YYYY-MM-DD)
- For entity names, extract the FULL legal name as stated in the document
- For clause/provision fields, summarize the key terms in 1-3 sentences
- For boolean-like fields (e.g., voluntaryPrepaymentPermitted), return "Yes", "No", or the specific condition
- "governingLaw" is the jurisdiction name only; "governingLawClause" is the full clause text

Respond with ONLY a fenced JSON block — no preamble, no commentary.`;

// --- Prompt builder ---

export function buildPnGroupPrompt(group: PnFieldGroup): string {
  const fieldLines = Object.entries(group.fields)
    .map(([key, desc]) => `  "${key}": "${desc}"`)
    .join(',\n');

  return `Extract the following fields from this Promissory Note document.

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

// --- Parallel extraction result type ---

export interface PnGroupResult {
  data: Record<string, unknown>;
}

// --- Merge parallel group results into a unified extraction result ---

export function mergePnGroupResults(
  groupResults: PnGroupResult[],
): {
  documentType: DocumentType;
  data: ExtractionResult;
  citations: CitationMap | null;
  transactionCitations: null;
  limitedPartnerCitations: null;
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

  return {
    documentType: 'promissory-note' as DocumentType,
    data: mergedData as unknown as ExtractionResult,
    citations: null, // Citations are extracted separately (progressive loading)
    transactionCitations: null,
    limitedPartnerCitations: null,
    citationsFallbackNeeded: true, // Always trigger citation background fetch
  };
}

export { PN_GROUP_SYSTEM_PROMPT };
