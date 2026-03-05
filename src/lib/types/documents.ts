export type DocumentType =
  | 'lpa'
  | 'agreement'
  | 'bank-statement'
  | 'valuation'
  | 'loan-statement'
  | 'promissory-note'
  | 'unit-purchase-agreement'
  | 'schedule-k1'
  | 'expense-report';

export interface LimitedPartner {
  lpName: string;
  lpAddress: string;
  lpCapitalCommitment: string;
  lpUnpaidCapitalCommitment: string;
  lpPercentageInterest: string;
  lpIsErisa: string;
  lpIsTaxExempt: string;
  lpIsNonUs: string;
  lpUbtiBlockerElection: string;
  lpEciBlockerElection: string;
  lpIsGovernmentPlan: string;
  lpIsBhcPartner: string;
  lpIsAffiliatedInvestor: string;
}

export interface LpaExtraction {
  // Section 1: Fund-Level Metadata — Core
  fundName: string;
  legalName: string;
  entityType: string;
  agreementType: string;
  executionDate: string;
  formationDate: string;
  certificateFilingDate: string;
  jurisdictionOfFormation: string;
  // Section 1: Fund-Level Metadata — Regulatory
  securitiesActRef: string;
  advisersActRef: string;
  investment1940ActRef: string;
  erisaRef: string;
  communicationsActRef: string;
  delawareActRef: string;

  // Section 2: Parties — General Partner
  gpName: string;
  gpEntityType: string;
  gpJurisdiction: string;
  gpCapitalCommitmentPctReq: string;
  gpDeemedContributionPct: string;
  gpRemovalPriceFormula: string;
  gpClawbackTerms: string;
  // Section 2: Parties — Investment Manager
  investmentManagerName: string;
  investmentManagerEntityType: string;
  advisoryAgreementRef: string;
  // Section 2: Parties — Initial Limited Partner
  initialLimitedPartnerName: string;
  initialLpWithdrawalTerms: string;
  // Section 2: Parties — Limited Partners (array)
  limitedPartners: LimitedPartner[];

  // Section 3: Capital Structure
  aggregateCapitalCommitments: string;
  commitmentPeriod: string;
  finalPermittedClosingDate: string;
  fundTermStructure: string;
  fullInvestmentThreshold: string;
  followOnInvestmentCap: string;
  aggregateCommitmentCap: string;

  // Section 4: Capital Contributions — Categories
  contributionPortfolioInvestments: string;
  contributionFollowOn: string;
  contributionManagementFee: string;
  contributionOrgExpenses: string;
  contributionPartnershipExpenses: string;
  contributionGuarantees: string;
  contributionCreditFacility: string;
  // Section 4: Capital Contributions — Mechanics
  paymentNoticeDays: string;
  referenceRateDefinition: string;
  additionalAmountFormula: string;
  proRataShareBasis: string;
  prePaymentAccountProvisions: string;

  // Section 5: Distribution Waterfall
  tier1ReturnOfCapital: string;
  tier1RealizedCapital: string;
  tier1WritedownShare: string;
  tier1RealizedCosts: string;
  tier2PreferredReturnRate: string;
  tier3CatchUpSplit: string;
  tier4CarriedInterestSplit: string;
  carriedInterestDefinition: string;
  distributionTimingRule: string;
  tempInvestmentProceedsTreatment: string;
  bridgeFinancingTreatment: string;
  reinvestmentAllowanceCap: string;

  // Section 6: Fees & Expenses
  managementFeeRate: string;
  managementFeePaymentDates: string;
  orgExpensesDefinition: string;
  partnershipExpensesDefinition: string;
  dealFeesOffsetTreatment: string;
  placementFeesTreatment: string;
  expenseAllocationMechanics: string;

  // Section 7: Borrowing & Leverage
  creditFacilityCap: string;
  guaranteeConditions: string;
  pledgeRights: string;
  erisaCapitalCallAccommodation: string;

  // Section 8: Key Person & Suspension
  designatedPersons: string;
  keyPersonEventTrigger: string;
  suspensionPeriod: string;
  followOnCapDuringSuspension: string;
  commitmentPeriodTermination: string;

  // Section 9: Clawback & Giveback
  finalClawbackAmount: string;
  interimClawbackAmount: string;
  clawbackDeterminationDate: string;
  clawbackGuarantees: string;
  afterTaxAmountDefinition: string;
  givebackPortfolioRelated: string;
  givebackOther: string;

  // Section 10: Transfer & Default
  defaultingLpDefinition: string;
  defaultedAmount: string;
  defaultedCapitalCommitment: string;
  assignmentRules: string;
  requiredWithdrawals: string;
  planAssetsCompliance: string;
  privateFoundationRules: string;

  // Section 11: Tax & Accounting
  fiscalYear: string;
  capitalAccountRules: string;
  profitLossAllocation: string;
  section704bCompliance: string;
  withholdingPaymentProvisions: string;
  partnershipRepresentative: string;
  imputedUnderpaymentAmount: string;

  // Section 12: Governance
  lpAdvisoryCommittee: string;
  majorityInInterestDefinition: string;
  amendmentThresholds: string;
  requiredInterestDefinition: string;
  votingBasis: string;
  affiliatedInvestorVotingExclusions: string;

  // Section 13: Investment Parameters
  investmentGuidelines: string;
  eligibleInvestments: string;
  coInvestmentPercentage: string;
  permanentInvestmentsDefinition: string;
  bridgeFinancingDefinition: string;
  mediaCompanyRestrictions: string;
  erisaCovenants: string;
  ubtiEciBlockerStructure: string;

  // Section 14: Miscellaneous Legal Terms
  governingLaw: string;
  jurisdictionVenue: string;
  confidentialityClause: string;
  indemnificationTerms: string;
  limitationOfLiability: string;
  willfulBreachDefinition: string;
}

export interface AgreementExtraction {
  agreementType: string;
  issuer: string;
  investorOrLender: string;
  principalAmount: string;
  interestRate: string;
  maturityDate: string;
  paymentFrequency: string;
  collateral: string;
  covenants: string;
  governingLaw: string;
}

export interface Transaction {
  date: string;
  description: string;
  amount: string;
  type: string;
  balance: string;
}

export interface BankStatementExtraction {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  statementPeriodStart: string;
  statementPeriodEnd: string;
  openingBalance: string;
  closingBalance: string;
  totalDeposits: string;
  totalWithdrawals: string;
  transactions: Transaction[];
}

export interface ValuationExtraction {
  assetOrFundName: string;
  valuationDate: string;
  nav: string;
  unitsOrSharesHeld: string;
  pricePerUnit: string;
  unrealizedGainLoss: string;
  costBasis: string;
  irr: string;
  moic: string;
  currency: string;
}

export interface LoanStatementExtraction {
  loanNumber: string;
  statementClosingDate: string;
  paymentDueDate: string;
  amountDue: string;
  borrower: string;
  previousBalance: string;
  advances: string;
  payments: string;
  currentBalance: string;
  principalDue: string;
  interestDue: string;
  lateFees: string;
  pastDuePayments: string;
  maturityDate: string;
  autoDebitAccountNumber: string;
  transactions: Transaction[];
}

export interface PromissoryNoteExtraction {
  // Section 1: Document Metadata
  documentTitle: string;
  documentType: string;
  internalReferenceNumber: string;
  effectiveDate: string;
  governingLaw: string;
  relatedAgreementsReferenced: string;

  // Section 2: Parties
  borrowerLegalName: string;
  borrowerEntityType: string;
  borrowerJurisdictionOfFormation: string;
  borrowerAddress: string;
  borrowerSignatoryName: string;
  borrowerSignatoryTitle: string;
  lenderLegalName: string;
  lenderEntityType: string;
  lenderAddress: string;
  lenderSignatoryName: string;
  lenderSignatoryTitle: string;
  additionalPartyNames: string;
  additionalPartyRole: string;
  additionalPartySignatoryName: string;
  additionalPartySignatoryTitle: string;
  additionalPartyAddress: string;

  // Section 3: Principal & Interest Terms
  principalAmount: string;
  currency: string;
  initialInterestRate: string;
  defaultInterestRateFirstTier: string;
  defaultInterestRateSecondTier: string;
  maxLegalInterestCapProvision: string;
  interestCalculationMethod: string;
  dayCountConvention: string;
  interestPaymentTiming: string;
  postMaturityInterestTreatment: string;

  // Section 4: Maturity & Repayment
  maturityDate: string;
  earlyMaturityTriggers: string;
  saleEventAccelerationClause: string;
  eventOfDefaultAccelerationClause: string;
  voluntaryPrepaymentPermitted: string;
  prepaymentNoticePeriod: string;
  prepaymentPremiumPenalty: string;

  // Section 5: Use of Proceeds
  permittedUseCategories: string;
  prohibitedUseCategories: string;
  acquisitionTargetsReferenced: string;

  // Section 6: Security & Collateral
  securedUnsecuredStatus: string;
  securityAgreementReference: string;
  collateralReference: string;
  obligationsSecuredDefinition: string;

  // Section 7: Events of Default
  failureToPayPrincipal: string;
  failureToPayInterest: string;
  curePeriod: string;
  voluntaryBankruptcyTrigger: string;
  involuntaryBankruptcyTrigger: string;
  bankruptcyCureDismissalPeriod: string;
  crossDefaultTrigger: string;
  judgmentThresholdTrigger: string;
  breachOfRepresentationsTrigger: string;
  breachOfCovenantsTrigger: string;
  automaticAccelerationProvisions: string;
  discretionaryAccelerationProvisions: string;
  collectionCostRecoveryProvision: string;

  // Section 8: Representations & Warranties
  corporateAuthorityRepresentation: string;
  authorizationOfIssuanceRepresentation: string;
  bindingObligationRepresentation: string;
  noOtherDebtInstrumentsRepresentation: string;
  useOfProceedsComplianceRepresentation: string;
  solvencyRepresentation: string;
  noFraudulentTransferRepresentation: string;

  // Section 9: Covenants
  indebtednessLimitation: string;
  permittedIndebtednessExceptions: string;
  lienRestriction: string;
  permittedLiensDefinition: string;
  restrictedPaymentsProhibition: string;
  assetDispositionRestriction: string;
  covenantDuration: string;

  // Section 10: Assignment & Transfer
  borrowerAssignmentRestriction: string;
  lenderAssignmentRights: string;
  successorsAndAssignsClause: string;

  // Section 11: Tax Provisions
  taxClassificationTreatment: string;
  reportingConsistencyObligation: string;

  // Section 12: Legal & Procedural Provisions
  waiverOfNoticeProvisions: string;
  amendmentRequirements: string;
  waiverRequirements: string;
  expenseReimbursementClause: string;
  governingLawClause: string;
  jurisdictionClause: string;
  venueClause: string;
  serviceOfProcessProvision: string;
  juryTrialWaiver: string;
  noticeMechanics: string;
  entireAgreementClause: string;
}

export interface UnitPurchaseAgreementExtraction {
  buyer: string;
  seller: string;
  entityName: string;
  unitsPurchased: string;
  pricePerUnit: string;
  totalPurchasePrice: string;
  closingDate: string;
  representationsSummary: string;
  conditionsPrecedent: string;
  indemnificationSummary: string;
  governingLaw: string;
  effectiveDate: string;
}

export interface ScheduleK1Extraction {
  // Header
  taxYear: string;
  isFinalK1: string;
  isAmendedK1: string;
  // Part I: Partnership Info
  partnershipEin: string;
  partnershipNameAddress: string;
  irsCenter: string;
  isPubliclyTradedPartnership: string;
  // Part II: Partner Info
  partnerTin: string;
  partnerNameAddress: string;
  partnerType: string;
  isDomesticPartner: string;
  disregardedEntityTin: string;
  disregardedEntityName: string;
  entityType: string;
  isRetirementPlan: string;
  profitBeginning: string;
  profitEnding: string;
  lossBeginning: string;
  lossEnding: string;
  capitalShareBeginning: string;
  capitalShareEnding: string;
  decreaseDueToSaleOrExchange: string;
  // K1-K3: Liabilities
  nonrecourseBeginning: string;
  nonrecourseEnding: string;
  qualifiedNonrecourseBeginning: string;
  qualifiedNonrecourseEnding: string;
  recourseBeginning: string;
  recourseEnding: string;
  hasLowerTierLiabilities: string;
  hasGuaranteesOrObligations: string;
  // L: Capital Account
  beginningCapitalAccount: string;
  capitalContributed: string;
  currentYearNetIncome: string;
  otherIncreaseDecrease: string;
  withdrawalsAndDistributions: string;
  endingCapitalAccount: string;
  // M-N
  hasBuiltInGainLoss: string;
  section704cBeginning: string;
  section704cEnding: string;
  // Part III: Income/Deductions/Credits
  box1OrdinaryBusinessIncome: string;
  box2NetRentalRealEstate: string;
  box3OtherNetRentalIncome: string;
  box4aGuaranteedPaymentsServices: string;
  box4bGuaranteedPaymentsCapital: string;
  box4cTotalGuaranteedPayments: string;
  box5InterestIncome: string;
  box6aOrdinaryDividends: string;
  box6bQualifiedDividends: string;
  box6cDividendEquivalents: string;
  box7Royalties: string;
  box8NetShortTermCapitalGain: string;
  box9aNetLongTermCapitalGain: string;
  box9bCollectiblesGain: string;
  box9cUnrecapturedSection1250Gain: string;
  box10NetSection1231Gain: string;
  box11OtherIncome: string;
  box12Section179Deduction: string;
  box13OtherDeductions: string;
  box14SelfEmploymentEarnings: string;
  box15Credits: string;
  box16ScheduleK3Attached: string;
  box17AmtItems: string;
  box18TaxExemptIncome: string;
  box19Distributions: string;
  box20OtherInformation: string;
  box21ForeignTaxesPaid: string;
  box22MultipleAtRiskActivities: string;
  box23MultiplePassiveActivities: string;
}

export interface ExpenseLineItem {
  date: string;
  expenseType: string;
  vendor: string;
  description: string;
  city: string;
  amount: string;
  paymentType: string;
}

export interface ReceiptExtraction {
  vendor: string;
  date: string;
  amount: string;
  description: string;
  sourcePage: number | null;
}

export type AuditStatus = 'matched' | 'amount-mismatch' | 'missing-receipt' | 'unmatched-receipt';

export interface AuditLineResult {
  lineItemIndex: number;
  receiptIndex: number | null;
  status: AuditStatus;
  reportedAmount: string;
  receiptAmount: string | null;
  amountDifference: string | null;
  notes: string;
  userOverride?: 'approved' | 'rejected' | null;
}

export interface AuditSummary {
  totalLineItems: number;
  matched: number;
  amountMismatches: number;
  missingReceipts: number;
  unmatchedReceipts: number;
  reportTotal: string;
  receiptTotal: string;
  isClean: boolean;
}

export interface ExpenseReportExtraction {
  employeeName: string;
  reportName: string;
  reportId: string;
  reportTotal: string;
  submissionDate: string;
  approvalStatus: string;
  approverName: string;
  department: string;
  expenseLineItems: ExpenseLineItem[];
  receipts: ReceiptExtraction[];
  auditResults: AuditLineResult[];
  auditSummary: AuditSummary;
}

export type ExtractionResult =
  | LpaExtraction
  | AgreementExtraction
  | BankStatementExtraction
  | ValuationExtraction
  | LoanStatementExtraction
  | PromissoryNoteExtraction
  | UnitPurchaseAgreementExtraction
  | ScheduleK1Extraction
  | ExpenseReportExtraction;

export interface DocumentRecord {
  id: string;
  fileName: string;
  fileType: string;
  documentType: DocumentType | null;
  status: 'queued' | 'phase1' | 'extracting' | 'rate-limited' | 'complete' | 'needs-review' | 'error';
  fileUrl: string;
  extractedData: ExtractionResult | null;
  rawText?: string;
  error?: string;
  retryCount?: number;
  /** AI-sourced citation map: fieldKey → { sourceText, sourcePage } */
  citations?: CitationMap | null;
  /** AI-sourced citations for transaction rows */
  transactionCitations?: TransactionCitations[] | null;
  /** AI-sourced citations for limited partner rows */
  limitedPartnerCitations?: LimitedPartnerCitations[] | null;
  /** Status of the background citation fetch (Stage 2) */
  citationsStatus?: 'pending' | 'loading' | 'complete' | 'error';
  /** Real-time progress stage during extraction */
  progressStage?: string;
  /** Validation issues from post-extraction validation layer */
  validationIssues?: ValidationIssue[];
  /** Evidence from deterministic extraction (for debugging/transparency) */
  deterministicEvidence?: Record<string, FieldEvidence>;
  /** Whether JSON repair was applied to the AI response (lower confidence) */
  jsonRepairApplied?: boolean;
  /** Fields that were extracted deterministically and don't need LLM citations */
  deterministicCitationFields?: string[];
  /** Phase 2 AI refinement status */
  aiStatus?: 'pending' | 'loading' | 'complete' | 'error';
  /** Tracks which fields came from deterministic vs AI extraction */
  fieldSources?: Record<string, 'deterministic' | 'ai'>;
  /** Confidence scores per field from Phase 1 deterministic extraction */
  fieldConfidence?: Record<string, number>;
  /** Timestamp when extraction started (for elapsed time display) */
  extractionStartedAt?: number;
  /** Completed progress steps for the live ticker */
  progressSteps?: Array<{ label: string; durationMs: number }>;
  /** Manual audit overrides for expense report line items: lineItemIndex → status */
  auditOverrides?: Record<number, 'approved' | 'rejected'>;
}

/** A validation issue detected during post-extraction validation */
export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
  expected?: string;
  actual?: string;
}

/** Evidence from deterministic (regex/anchor) extraction of a field */
export interface FieldEvidence {
  /** Exact matched text snippet from the document */
  sourceText: string;
  /** 1-indexed page number (from --- Page N --- markers) */
  sourcePage: number | null;
  /** Extraction method used */
  method: 'regex' | 'anchor' | 'structure';
  /** Confidence score 0.0 - 1.0 */
  confidence: number;
}

// Field label mappings for table display
export const FIELD_LABELS: Record<string, string> = {
  // LPA — Section 1: Fund-Level Metadata
  fundName: 'Fund Name',
  legalName: 'Legal Name',
  entityType: 'Entity Type',
  agreementType: 'Agreement Type',
  executionDate: 'Execution Date',
  formationDate: 'Formation Date',
  certificateFilingDate: 'Certificate Filing Date',
  jurisdictionOfFormation: 'Jurisdiction of Formation',
  securitiesActRef: 'Securities Act Reference',
  advisersActRef: 'Investment Advisers Act Reference',
  investment1940ActRef: 'Investment Company Act of 1940 Reference',
  erisaRef: 'ERISA Reference',
  communicationsActRef: 'Communications Act Reference',
  delawareActRef: 'Delaware Act Reference',
  // LPA — Section 2: Parties
  gpName: 'General Partner Name',
  gpEntityType: 'GP Entity Type',
  gpJurisdiction: 'GP Jurisdiction',
  gpCapitalCommitmentPctReq: 'GP Capital Commitment % Requirement',
  gpDeemedContributionPct: 'GP Deemed Contribution %',
  gpRemovalPriceFormula: 'GP Removal Price Formula',
  gpClawbackTerms: 'GP Clawback Terms',
  investmentManagerName: 'Investment Manager Name',
  investmentManagerEntityType: 'Investment Manager Entity Type',
  advisoryAgreementRef: 'Advisory Agreement Reference',
  initialLimitedPartnerName: 'Initial Limited Partner Name',
  initialLpWithdrawalTerms: 'Initial LP Withdrawal Terms',
  // LPA — Section 3: Capital Structure
  aggregateCapitalCommitments: 'Aggregate Capital Commitments',
  commitmentPeriod: 'Commitment Period',
  finalPermittedClosingDate: 'Final Permitted Closing Date',
  fundTermStructure: 'Fund Term Structure',
  fullInvestmentThreshold: 'Full Investment Threshold',
  followOnInvestmentCap: 'Follow-On Investment Cap',
  aggregateCommitmentCap: 'Aggregate Commitment Cap',
  // LPA — Section 4: Capital Contributions
  contributionPortfolioInvestments: 'Contribution - Portfolio Investments',
  contributionFollowOn: 'Contribution - Follow-On',
  contributionManagementFee: 'Contribution - Management Fee',
  contributionOrgExpenses: 'Contribution - Organizational Expenses',
  contributionPartnershipExpenses: 'Contribution - Partnership Expenses',
  contributionGuarantees: 'Contribution - Guarantees',
  contributionCreditFacility: 'Contribution - Credit Facility',
  paymentNoticeDays: 'Payment Notice Period (Days)',
  referenceRateDefinition: 'Reference Rate Definition',
  additionalAmountFormula: 'Additional Amount Formula',
  proRataShareBasis: 'Pro Rata Share Basis',
  prePaymentAccountProvisions: 'Pre-Payment Account Provisions',
  // LPA — Section 5: Distribution Waterfall
  tier1ReturnOfCapital: 'Tier 1 - Return of Capital',
  tier1RealizedCapital: 'Tier 1 - Realized Capital',
  tier1WritedownShare: 'Tier 1 - Writedown Share',
  tier1RealizedCosts: 'Tier 1 - Realized Costs',
  tier2PreferredReturnRate: 'Tier 2 - Preferred Return Rate',
  tier3CatchUpSplit: 'Tier 3 - Catch-Up Split',
  tier4CarriedInterestSplit: 'Tier 4 - Carried Interest Split',
  carriedInterestDefinition: 'Carried Interest Definition',
  distributionTimingRule: 'Distribution Timing Rule',
  tempInvestmentProceedsTreatment: 'Temporary Investment Proceeds Treatment',
  bridgeFinancingTreatment: 'Bridge Financing Treatment',
  reinvestmentAllowanceCap: 'Reinvestment Allowance Cap',
  // LPA — Section 6: Fees & Expenses
  managementFeeRate: 'Management Fee Rate',
  managementFeePaymentDates: 'Management Fee Payment Dates',
  orgExpensesDefinition: 'Organizational Expenses Definition',
  partnershipExpensesDefinition: 'Partnership Expenses Definition',
  dealFeesOffsetTreatment: 'Deal Fees Offset Treatment',
  placementFeesTreatment: 'Placement Fees Treatment',
  expenseAllocationMechanics: 'Expense Allocation Mechanics',
  // LPA — Section 7: Borrowing & Leverage
  creditFacilityCap: 'Credit Facility Cap',
  guaranteeConditions: 'Guarantee Conditions',
  pledgeRights: 'Pledge Rights',
  erisaCapitalCallAccommodation: 'ERISA Capital Call Accommodation',
  // LPA — Section 8: Key Person & Suspension
  designatedPersons: 'Designated Persons',
  keyPersonEventTrigger: 'Key Person Event Trigger',
  suspensionPeriod: 'Suspension Period',
  followOnCapDuringSuspension: 'Follow-On Cap During Suspension',
  commitmentPeriodTermination: 'Commitment Period Termination',
  // LPA — Section 9: Clawback & Giveback
  finalClawbackAmount: 'Final Clawback Amount',
  interimClawbackAmount: 'Interim Clawback Amount',
  clawbackDeterminationDate: 'Clawback Determination Date',
  clawbackGuarantees: 'Clawback Guarantees',
  afterTaxAmountDefinition: 'After-Tax Amount Definition',
  givebackPortfolioRelated: 'Giveback - Portfolio Related',
  givebackOther: 'Giveback - Other',
  // LPA — Section 10: Transfer & Default
  defaultingLpDefinition: 'Defaulting LP Definition',
  defaultedAmount: 'Defaulted Amount',
  defaultedCapitalCommitment: 'Defaulted Capital Commitment',
  assignmentRules: 'Assignment Rules',
  requiredWithdrawals: 'Required Withdrawals',
  planAssetsCompliance: 'Plan Assets Compliance',
  privateFoundationRules: 'Private Foundation Rules',
  // LPA — Section 11: Tax & Accounting
  fiscalYear: 'Fiscal Year',
  capitalAccountRules: 'Capital Account Rules',
  profitLossAllocation: 'Profit/Loss Allocation',
  section704bCompliance: 'Section 704(b) Compliance',
  withholdingPaymentProvisions: 'Withholding Payment Provisions',
  partnershipRepresentative: 'Partnership Representative',
  imputedUnderpaymentAmount: 'Imputed Underpayment Amount',
  // LPA — Section 12: Governance
  lpAdvisoryCommittee: 'LP Advisory Committee',
  majorityInInterestDefinition: 'Majority in Interest Definition',
  amendmentThresholds: 'Amendment Thresholds',
  requiredInterestDefinition: 'Required Interest Definition',
  votingBasis: 'Voting Basis',
  affiliatedInvestorVotingExclusions: 'Affiliated Investor Voting Exclusions',
  // LPA — Section 13: Investment Parameters
  investmentGuidelines: 'Investment Guidelines',
  eligibleInvestments: 'Eligible Investments',
  coInvestmentPercentage: 'Co-Investment Percentage',
  permanentInvestmentsDefinition: 'Permanent Investments Definition',
  bridgeFinancingDefinition: 'Bridge Financing Definition',
  mediaCompanyRestrictions: 'Media Company Restrictions',
  erisaCovenants: 'ERISA Covenants',
  ubtiEciBlockerStructure: 'UBTI/ECI Blocker Structure',
  // LPA — Section 14: Miscellaneous Legal
  governingLaw: 'Governing Law',
  jurisdictionVenue: 'Jurisdiction / Venue',
  confidentialityClause: 'Confidentiality Clause',
  indemnificationTerms: 'Indemnification Terms',
  limitationOfLiability: 'Limitation of Liability',
  willfulBreachDefinition: 'Willful Breach Definition',
  // Agreement (governingLaw and agreementType already declared above)
  issuer: 'Issuer',
  investorOrLender: 'Investor / Lender',
  principalAmount: 'Principal Amount',
  interestRate: 'Interest Rate',
  maturityDate: 'Maturity Date',
  paymentFrequency: 'Payment Frequency',
  collateral: 'Collateral / Security',
  covenants: 'Covenants',
  bankName: 'Bank Name',
  accountNumber: 'Account Number',
  accountHolder: 'Account Holder',
  statementPeriodStart: 'Period Start',
  statementPeriodEnd: 'Period End',
  openingBalance: 'Opening Balance',
  closingBalance: 'Closing Balance',
  totalDeposits: 'Total Deposits',
  totalWithdrawals: 'Total Withdrawals',
  assetOrFundName: 'Asset / Fund Name',
  valuationDate: 'Valuation Date',
  nav: 'NAV',
  unitsOrSharesHeld: 'Units / Shares Held',
  pricePerUnit: 'Price Per Unit',
  unrealizedGainLoss: 'Unrealized Gain/Loss',
  costBasis: 'Cost Basis',
  irr: 'IRR',
  moic: 'MOIC',
  currency: 'Currency',
  // Loan Statement
  loanNumber: 'Loan Number',
  statementClosingDate: 'Statement Closing Date',
  paymentDueDate: 'Payment Due Date',
  amountDue: 'Amount Due',
  borrower: 'Borrower',
  previousBalance: 'Previous Balance',
  advances: 'Advances / Debits',
  payments: 'Payments / Credits',
  currentBalance: 'Current Balance',
  principalDue: 'Principal Due',
  interestDue: 'Interest Due',
  lateFees: 'Late Fees',
  pastDuePayments: 'Past Due Payments',
  autoDebitAccountNumber: 'Auto-Debit Account No.',
  // Promissory Note — Section 1: Document Metadata
  documentTitle: 'Document Title',
  // documentType label: intentionally omitted — shared key handled contextually
  internalReferenceNumber: 'Internal Reference Number',
  effectiveDate: 'Effective Date',
  // governingLaw already declared above
  relatedAgreementsReferenced: 'Related Agreements Referenced',
  // Promissory Note — Section 2: Parties
  borrowerLegalName: 'Borrower Legal Name',
  borrowerEntityType: 'Borrower Entity Type',
  borrowerJurisdictionOfFormation: 'Borrower Jurisdiction of Formation',
  borrowerAddress: 'Borrower Address',
  borrowerSignatoryName: 'Borrower Signatory Name',
  borrowerSignatoryTitle: 'Borrower Signatory Title',
  lenderLegalName: 'Lender Legal Name',
  lenderEntityType: 'Lender Entity Type',
  lenderAddress: 'Lender Address',
  lenderSignatoryName: 'Lender Signatory Name',
  lenderSignatoryTitle: 'Lender Signatory Title',
  additionalPartyNames: 'Additional Party Name(s)',
  additionalPartyRole: 'Additional Party Role',
  additionalPartySignatoryName: 'Additional Party Signatory Name',
  additionalPartySignatoryTitle: 'Additional Party Signatory Title',
  additionalPartyAddress: 'Additional Party Address',
  // Promissory Note — Section 3: Principal & Interest Terms
  // principalAmount, currency already declared above
  initialInterestRate: 'Initial Interest Rate',
  defaultInterestRateFirstTier: 'Default Interest Rate (First Tier)',
  defaultInterestRateSecondTier: 'Default Interest Rate (Second Tier)',
  maxLegalInterestCapProvision: 'Maximum Legal Interest Cap Provision',
  interestCalculationMethod: 'Interest Calculation Method',
  dayCountConvention: 'Day Count Convention',
  interestPaymentTiming: 'Interest Payment Timing',
  postMaturityInterestTreatment: 'Post-Maturity Interest Treatment',
  // Promissory Note — Section 4: Maturity & Repayment
  // maturityDate already declared above
  earlyMaturityTriggers: 'Early Maturity Triggers',
  saleEventAccelerationClause: 'Sale Event Acceleration Clause',
  eventOfDefaultAccelerationClause: 'Event of Default Acceleration Clause',
  voluntaryPrepaymentPermitted: 'Voluntary Prepayment Permitted',
  prepaymentNoticePeriod: 'Prepayment Notice Period',
  prepaymentPremiumPenalty: 'Prepayment Premium/Penalty',
  // Promissory Note — Section 5: Use of Proceeds
  permittedUseCategories: 'Permitted Use Categories',
  prohibitedUseCategories: 'Prohibited Use Categories',
  acquisitionTargetsReferenced: 'Acquisition Targets Referenced',
  // Promissory Note — Section 6: Security & Collateral
  securedUnsecuredStatus: 'Secured/Unsecured Status',
  securityAgreementReference: 'Security Agreement Reference',
  collateralReference: 'Collateral Reference',
  obligationsSecuredDefinition: 'Obligations Secured Definition',
  // Promissory Note — Section 7: Events of Default
  failureToPayPrincipal: 'Failure to Pay (Principal)',
  failureToPayInterest: 'Failure to Pay (Interest)',
  curePeriod: 'Cure Period',
  voluntaryBankruptcyTrigger: 'Voluntary Bankruptcy Trigger',
  involuntaryBankruptcyTrigger: 'Involuntary Bankruptcy Trigger',
  bankruptcyCureDismissalPeriod: 'Bankruptcy Cure/Dismissal Period',
  crossDefaultTrigger: 'Cross-Default Trigger',
  judgmentThresholdTrigger: 'Judgment Threshold Trigger',
  breachOfRepresentationsTrigger: 'Breach of Representations Trigger',
  breachOfCovenantsTrigger: 'Breach of Covenants Trigger',
  automaticAccelerationProvisions: 'Automatic Acceleration Provisions',
  discretionaryAccelerationProvisions: 'Discretionary Acceleration Provisions',
  collectionCostRecoveryProvision: 'Collection Cost Recovery Provision',
  // Promissory Note — Section 8: Representations & Warranties
  corporateAuthorityRepresentation: 'Corporate Authority Representation',
  authorizationOfIssuanceRepresentation: 'Authorization of Issuance Representation',
  bindingObligationRepresentation: 'Binding Obligation Representation',
  noOtherDebtInstrumentsRepresentation: 'No Other Debt Instruments Representation',
  useOfProceedsComplianceRepresentation: 'Use of Proceeds Compliance Representation',
  solvencyRepresentation: 'Solvency Representation',
  noFraudulentTransferRepresentation: 'No Fraudulent Transfer Representation',
  // Promissory Note — Section 9: Covenants
  indebtednessLimitation: 'Indebtedness Limitation',
  permittedIndebtednessExceptions: 'Permitted Indebtedness Exceptions',
  lienRestriction: 'Lien Restriction',
  permittedLiensDefinition: 'Permitted Liens Definition',
  restrictedPaymentsProhibition: 'Restricted Payments Prohibition',
  assetDispositionRestriction: 'Asset Disposition Restriction',
  covenantDuration: 'Covenant Duration',
  // Promissory Note — Section 10: Assignment & Transfer
  borrowerAssignmentRestriction: 'Borrower Assignment Restriction',
  lenderAssignmentRights: 'Lender Assignment Rights',
  successorsAndAssignsClause: 'Successors and Assigns Clause',
  // Promissory Note — Section 11: Tax Provisions
  taxClassificationTreatment: 'Tax Classification Treatment',
  reportingConsistencyObligation: 'Reporting Consistency Obligation',
  // Promissory Note — Section 12: Legal & Procedural Provisions
  waiverOfNoticeProvisions: 'Waiver of Notice Provisions',
  amendmentRequirements: 'Amendment Requirements',
  waiverRequirements: 'Waiver Requirements',
  expenseReimbursementClause: 'Expense Reimbursement Clause',
  governingLawClause: 'Governing Law Clause',
  jurisdictionClause: 'Jurisdiction Clause',
  venueClause: 'Venue Clause',
  serviceOfProcessProvision: 'Service of Process Provision',
  juryTrialWaiver: 'Jury Trial Waiver',
  noticeMechanics: 'Notice Mechanics',
  entireAgreementClause: 'Entire Agreement Clause',
  // Unit Purchase Agreement
  buyer: 'Buyer',
  seller: 'Seller',
  entityName: 'Entity Name',
  unitsPurchased: 'Units Purchased',
  totalPurchasePrice: 'Total Purchase Price',
  closingDate: 'Closing Date',
  representationsSummary: 'Representations & Warranties',
  conditionsPrecedent: 'Conditions Precedent',
  indemnificationSummary: 'Indemnification Summary',
  // Schedule K-1 — Header
  taxYear: 'Tax Year',
  isFinalK1: 'Final K-1',
  isAmendedK1: 'Amended K-1',
  // Schedule K-1 — Part I: Partnership Info
  partnershipEin: 'Partnership EIN (A)',
  partnershipNameAddress: 'Partnership Name & Address (B)',
  irsCenter: 'IRS Center (C)',
  isPubliclyTradedPartnership: 'Publicly Traded Partnership (D)',
  // Schedule K-1 — Part II: Partner Info
  partnerTin: "Partner's TIN (E)",
  partnerNameAddress: "Partner's Name & Address (F)",
  partnerType: 'Partner Type (G)',
  isDomesticPartner: 'Domestic/Foreign Partner (H1)',
  disregardedEntityTin: 'Disregarded Entity TIN (H2)',
  disregardedEntityName: 'Disregarded Entity Name (H2)',
  isRetirementPlan: 'Retirement Plan (I2)',
  profitBeginning: 'Profit % - Beginning (J)',
  profitEnding: 'Profit % - Ending (J)',
  lossBeginning: 'Loss % - Beginning (J)',
  lossEnding: 'Loss % - Ending (J)',
  capitalShareBeginning: 'Capital % - Beginning (J)',
  capitalShareEnding: 'Capital % - Ending (J)',
  decreaseDueToSaleOrExchange: 'Decrease Due to Sale/Exchange (J)',
  // Schedule K-1 — K1-K3: Liabilities
  nonrecourseBeginning: 'Nonrecourse - Beginning (K1)',
  nonrecourseEnding: 'Nonrecourse - Ending (K1)',
  qualifiedNonrecourseBeginning: 'Qualified Nonrecourse - Beginning (K1)',
  qualifiedNonrecourseEnding: 'Qualified Nonrecourse - Ending (K1)',
  recourseBeginning: 'Recourse - Beginning (K1)',
  recourseEnding: 'Recourse - Ending (K1)',
  hasLowerTierLiabilities: 'Lower-Tier Liabilities (K2)',
  hasGuaranteesOrObligations: 'Guarantees/Obligations (K3)',
  // Schedule K-1 — L: Capital Account
  beginningCapitalAccount: 'Beginning Capital Account (L)',
  capitalContributed: 'Capital Contributed (L)',
  currentYearNetIncome: 'Current Year Net Income (L)',
  otherIncreaseDecrease: 'Other Increase/Decrease (L)',
  withdrawalsAndDistributions: 'Withdrawals & Distributions (L)',
  endingCapitalAccount: 'Ending Capital Account (L)',
  // Schedule K-1 — M-N
  hasBuiltInGainLoss: 'Built-in Gain/Loss (M)',
  section704cBeginning: 'Section 704(c) - Beginning (N)',
  section704cEnding: 'Section 704(c) - Ending (N)',
  // Schedule K-1 — Part III: Income/Deductions/Credits
  box1OrdinaryBusinessIncome: 'Box 1 - Ordinary Business Income',
  box2NetRentalRealEstate: 'Box 2 - Net Rental Real Estate',
  box3OtherNetRentalIncome: 'Box 3 - Other Net Rental Income',
  box4aGuaranteedPaymentsServices: 'Box 4a - Guaranteed Payments (Services)',
  box4bGuaranteedPaymentsCapital: 'Box 4b - Guaranteed Payments (Capital)',
  box4cTotalGuaranteedPayments: 'Box 4c - Total Guaranteed Payments',
  box5InterestIncome: 'Box 5 - Interest Income',
  box6aOrdinaryDividends: 'Box 6a - Ordinary Dividends',
  box6bQualifiedDividends: 'Box 6b - Qualified Dividends',
  box6cDividendEquivalents: 'Box 6c - Dividend Equivalents',
  box7Royalties: 'Box 7 - Royalties',
  box8NetShortTermCapitalGain: 'Box 8 - Net Short-Term Capital Gain',
  box9aNetLongTermCapitalGain: 'Box 9a - Net Long-Term Capital Gain',
  box9bCollectiblesGain: 'Box 9b - Collectibles (28%) Gain',
  box9cUnrecapturedSection1250Gain: 'Box 9c - Unrecaptured Sec. 1250 Gain',
  box10NetSection1231Gain: 'Box 10 - Net Section 1231 Gain',
  box11OtherIncome: 'Box 11 - Other Income (Loss)',
  box12Section179Deduction: 'Box 12 - Section 179 Deduction',
  box13OtherDeductions: 'Box 13 - Other Deductions',
  box14SelfEmploymentEarnings: 'Box 14 - Self-Employment Earnings',
  box15Credits: 'Box 15 - Credits',
  box16ScheduleK3Attached: 'Box 16 - Schedule K-3 Attached',
  box17AmtItems: 'Box 17 - AMT Items',
  box18TaxExemptIncome: 'Box 18 - Tax-Exempt Income',
  box19Distributions: 'Box 19 - Distributions',
  box20OtherInformation: 'Box 20 - Other Information',
  box21ForeignTaxesPaid: 'Box 21 - Foreign Taxes Paid/Accrued',
  box22MultipleAtRiskActivities: 'Box 22 - At-Risk Activities',
  box23MultiplePassiveActivities: 'Box 23 - Passive Activities',
  // Expense Report
  employeeName: 'Employee Name',
  reportName: 'Report Name',
  reportId: 'Report ID',
  reportTotal: 'Report Total',
  submissionDate: 'Submission Date',
  approvalStatus: 'Approval Status',
  approverName: 'Approver Name',
  department: 'Department',
};

// Fields to display per document type (excludes nested arrays like transactions)
export const DOCUMENT_FIELDS: Record<DocumentType, string[]> = {
  lpa: [
    // Section 1: Fund-Level Metadata
    'fundName', 'legalName', 'entityType', 'agreementType', 'executionDate',
    'formationDate', 'certificateFilingDate', 'jurisdictionOfFormation',
    'securitiesActRef', 'advisersActRef', 'investment1940ActRef', 'erisaRef',
    'communicationsActRef', 'delawareActRef',
    // Section 2: Parties
    'gpName', 'gpEntityType', 'gpJurisdiction', 'gpCapitalCommitmentPctReq',
    'gpDeemedContributionPct', 'gpRemovalPriceFormula', 'gpClawbackTerms',
    'investmentManagerName', 'investmentManagerEntityType', 'advisoryAgreementRef',
    'initialLimitedPartnerName', 'initialLpWithdrawalTerms',
    // Section 3: Capital Structure
    'aggregateCapitalCommitments', 'commitmentPeriod', 'finalPermittedClosingDate',
    'fundTermStructure', 'fullInvestmentThreshold', 'followOnInvestmentCap',
    'aggregateCommitmentCap',
    // Section 4: Capital Contributions
    'contributionPortfolioInvestments', 'contributionFollowOn', 'contributionManagementFee',
    'contributionOrgExpenses', 'contributionPartnershipExpenses', 'contributionGuarantees',
    'contributionCreditFacility', 'paymentNoticeDays', 'referenceRateDefinition',
    'additionalAmountFormula', 'proRataShareBasis', 'prePaymentAccountProvisions',
    // Section 5: Distribution Waterfall
    'tier1ReturnOfCapital', 'tier1RealizedCapital', 'tier1WritedownShare',
    'tier1RealizedCosts', 'tier2PreferredReturnRate', 'tier3CatchUpSplit',
    'tier4CarriedInterestSplit', 'carriedInterestDefinition', 'distributionTimingRule',
    'tempInvestmentProceedsTreatment', 'bridgeFinancingTreatment', 'reinvestmentAllowanceCap',
    // Section 6: Fees & Expenses
    'managementFeeRate', 'managementFeePaymentDates', 'orgExpensesDefinition',
    'partnershipExpensesDefinition', 'dealFeesOffsetTreatment', 'placementFeesTreatment',
    'expenseAllocationMechanics',
    // Section 7: Borrowing & Leverage
    'creditFacilityCap', 'guaranteeConditions', 'pledgeRights', 'erisaCapitalCallAccommodation',
    // Section 8: Key Person & Suspension
    'designatedPersons', 'keyPersonEventTrigger', 'suspensionPeriod',
    'followOnCapDuringSuspension', 'commitmentPeriodTermination',
    // Section 9: Clawback & Giveback
    'finalClawbackAmount', 'interimClawbackAmount', 'clawbackDeterminationDate',
    'clawbackGuarantees', 'afterTaxAmountDefinition', 'givebackPortfolioRelated',
    'givebackOther',
    // Section 10: Transfer & Default
    'defaultingLpDefinition', 'defaultedAmount', 'defaultedCapitalCommitment',
    'assignmentRules', 'requiredWithdrawals', 'planAssetsCompliance', 'privateFoundationRules',
    // Section 11: Tax & Accounting
    'fiscalYear', 'capitalAccountRules', 'profitLossAllocation', 'section704bCompliance',
    'withholdingPaymentProvisions', 'partnershipRepresentative', 'imputedUnderpaymentAmount',
    // Section 12: Governance
    'lpAdvisoryCommittee', 'majorityInInterestDefinition', 'amendmentThresholds',
    'requiredInterestDefinition', 'votingBasis', 'affiliatedInvestorVotingExclusions',
    // Section 13: Investment Parameters
    'investmentGuidelines', 'eligibleInvestments', 'coInvestmentPercentage',
    'permanentInvestmentsDefinition', 'bridgeFinancingDefinition', 'mediaCompanyRestrictions',
    'erisaCovenants', 'ubtiEciBlockerStructure',
    // Section 14: Miscellaneous Legal Terms
    'governingLaw', 'jurisdictionVenue', 'confidentialityClause', 'indemnificationTerms',
    'limitationOfLiability', 'willfulBreachDefinition',
  ],
  agreement: [
    'agreementType', 'issuer', 'investorOrLender', 'principalAmount',
    'interestRate', 'maturityDate', 'paymentFrequency', 'collateral',
    'covenants', 'governingLaw',
  ],
  'bank-statement': [
    'bankName', 'accountNumber', 'accountHolder', 'statementPeriodStart',
    'statementPeriodEnd', 'openingBalance', 'closingBalance', 'totalDeposits',
    'totalWithdrawals',
  ],
  valuation: [
    'assetOrFundName', 'valuationDate', 'nav', 'unitsOrSharesHeld',
    'pricePerUnit', 'unrealizedGainLoss', 'costBasis', 'irr', 'moic', 'currency',
  ],
  'loan-statement': [
    'loanNumber', 'statementClosingDate', 'paymentDueDate', 'amountDue',
    'borrower', 'previousBalance', 'advances', 'payments', 'currentBalance',
    'principalDue', 'interestDue', 'lateFees', 'pastDuePayments',
    'maturityDate', 'autoDebitAccountNumber',
  ],
  'promissory-note': [
    // Section 1: Document Metadata
    'documentTitle', 'documentType', 'internalReferenceNumber', 'effectiveDate',
    'governingLaw', 'relatedAgreementsReferenced',
    // Section 2: Parties
    'borrowerLegalName', 'borrowerEntityType', 'borrowerJurisdictionOfFormation',
    'borrowerAddress', 'borrowerSignatoryName', 'borrowerSignatoryTitle',
    'lenderLegalName', 'lenderEntityType', 'lenderAddress',
    'lenderSignatoryName', 'lenderSignatoryTitle',
    'additionalPartyNames', 'additionalPartyRole', 'additionalPartySignatoryName',
    'additionalPartySignatoryTitle', 'additionalPartyAddress',
    // Section 3: Principal & Interest Terms
    'principalAmount', 'currency', 'initialInterestRate',
    'defaultInterestRateFirstTier', 'defaultInterestRateSecondTier',
    'maxLegalInterestCapProvision', 'interestCalculationMethod',
    'dayCountConvention', 'interestPaymentTiming', 'postMaturityInterestTreatment',
    // Section 4: Maturity & Repayment
    'maturityDate', 'earlyMaturityTriggers', 'saleEventAccelerationClause',
    'eventOfDefaultAccelerationClause', 'voluntaryPrepaymentPermitted',
    'prepaymentNoticePeriod', 'prepaymentPremiumPenalty',
    // Section 5: Use of Proceeds
    'permittedUseCategories', 'prohibitedUseCategories', 'acquisitionTargetsReferenced',
    // Section 6: Security & Collateral
    'securedUnsecuredStatus', 'securityAgreementReference',
    'collateralReference', 'obligationsSecuredDefinition',
    // Section 7: Events of Default
    'failureToPayPrincipal', 'failureToPayInterest', 'curePeriod',
    'voluntaryBankruptcyTrigger', 'involuntaryBankruptcyTrigger',
    'bankruptcyCureDismissalPeriod', 'crossDefaultTrigger',
    'judgmentThresholdTrigger', 'breachOfRepresentationsTrigger',
    'breachOfCovenantsTrigger', 'automaticAccelerationProvisions',
    'discretionaryAccelerationProvisions', 'collectionCostRecoveryProvision',
    // Section 8: Representations & Warranties
    'corporateAuthorityRepresentation', 'authorizationOfIssuanceRepresentation',
    'bindingObligationRepresentation', 'noOtherDebtInstrumentsRepresentation',
    'useOfProceedsComplianceRepresentation', 'solvencyRepresentation',
    'noFraudulentTransferRepresentation',
    // Section 9: Covenants
    'indebtednessLimitation', 'permittedIndebtednessExceptions',
    'lienRestriction', 'permittedLiensDefinition',
    'restrictedPaymentsProhibition', 'assetDispositionRestriction', 'covenantDuration',
    // Section 10: Assignment & Transfer
    'borrowerAssignmentRestriction', 'lenderAssignmentRights', 'successorsAndAssignsClause',
    // Section 11: Tax Provisions
    'taxClassificationTreatment', 'reportingConsistencyObligation',
    // Section 12: Legal & Procedural Provisions
    'waiverOfNoticeProvisions', 'amendmentRequirements', 'waiverRequirements',
    'expenseReimbursementClause', 'governingLawClause', 'jurisdictionClause',
    'venueClause', 'serviceOfProcessProvision', 'juryTrialWaiver',
    'noticeMechanics', 'entireAgreementClause',
  ],
  'unit-purchase-agreement': [
    'buyer', 'seller', 'entityName', 'unitsPurchased', 'pricePerUnit',
    'totalPurchasePrice', 'closingDate', 'representationsSummary',
    'conditionsPrecedent', 'indemnificationSummary', 'governingLaw', 'effectiveDate',
  ],
  'schedule-k1': [
    // Header
    'taxYear', 'isFinalK1', 'isAmendedK1',
    // Part I: Partnership Info
    'partnershipEin', 'partnershipNameAddress', 'irsCenter', 'isPubliclyTradedPartnership',
    // Part II: Partner Info
    'partnerTin', 'partnerNameAddress', 'partnerType', 'isDomesticPartner',
    'disregardedEntityTin', 'disregardedEntityName', 'entityType', 'isRetirementPlan',
    'profitBeginning', 'profitEnding', 'lossBeginning', 'lossEnding',
    'capitalShareBeginning', 'capitalShareEnding', 'decreaseDueToSaleOrExchange',
    // K1-K3: Liabilities
    'nonrecourseBeginning', 'nonrecourseEnding',
    'qualifiedNonrecourseBeginning', 'qualifiedNonrecourseEnding',
    'recourseBeginning', 'recourseEnding',
    'hasLowerTierLiabilities', 'hasGuaranteesOrObligations',
    // L: Capital Account
    'beginningCapitalAccount', 'capitalContributed', 'currentYearNetIncome',
    'otherIncreaseDecrease', 'withdrawalsAndDistributions', 'endingCapitalAccount',
    // M-N
    'hasBuiltInGainLoss', 'section704cBeginning', 'section704cEnding',
    // Part III: Income/Deductions/Credits
    'box1OrdinaryBusinessIncome', 'box2NetRentalRealEstate', 'box3OtherNetRentalIncome',
    'box4aGuaranteedPaymentsServices', 'box4bGuaranteedPaymentsCapital', 'box4cTotalGuaranteedPayments',
    'box5InterestIncome', 'box6aOrdinaryDividends', 'box6bQualifiedDividends', 'box6cDividendEquivalents',
    'box7Royalties', 'box8NetShortTermCapitalGain',
    'box9aNetLongTermCapitalGain', 'box9bCollectiblesGain', 'box9cUnrecapturedSection1250Gain',
    'box10NetSection1231Gain', 'box11OtherIncome', 'box12Section179Deduction',
    'box13OtherDeductions', 'box14SelfEmploymentEarnings', 'box15Credits',
    'box16ScheduleK3Attached', 'box17AmtItems', 'box18TaxExemptIncome',
    'box19Distributions', 'box20OtherInformation', 'box21ForeignTaxesPaid',
    'box22MultipleAtRiskActivities', 'box23MultiplePassiveActivities',
  ],
  'expense-report': [
    'employeeName', 'reportName', 'reportId', 'reportTotal',
    'submissionDate', 'approvalStatus', 'approverName', 'department',
  ],
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  lpa: 'LPA / Side Letter',
  agreement: 'Investment / Loan / Bond Agreement',
  'bank-statement': 'Bank Statement',
  valuation: 'Investment / Asset Valuation',
  'loan-statement': 'Loan Statement',
  'promissory-note': 'Promissory Note',
  'unit-purchase-agreement': 'Unit Purchase Agreement',
  'schedule-k1': 'Schedule K-1 (Form 1065)',
  'expense-report': 'Concur Expense Report',
};

export interface HighlightRequest {
  searchText: string;
  fieldKey: string;
  fieldLabel?: string;
  source: 'field' | 'transaction' | 'limitedPartner';
  txIndex?: number;
  txField?: string;
  lpIndex?: number;
  lpField?: string;
  /** AI-sourced citation: verbatim snippet to search for instead of searchText */
  sourceText?: string;
  /** AI-sourced page hint: 1-indexed page to prioritize */
  sourcePage?: number | null;
}

/** Citation data returned by the AI for a single extracted field */
export interface FieldCitation {
  /** Verbatim text snippet from the document containing the value and surrounding context */
  sourceText: string;
  /** 1-indexed page number where this value appears (null if unknown or single-page) */
  sourcePage: number | null;
}

/** Map of field key → citation for that field */
export type CitationMap = Record<string, FieldCitation>;

/** Citation data for a single transaction row */
export interface TransactionCitations {
  date?: FieldCitation;
  description?: FieldCitation;
  amount?: FieldCitation;
  type?: FieldCitation;
  balance?: FieldCitation;
}

/** Citation data for a single limited partner row */
export interface LimitedPartnerCitations {
  lpName?: FieldCitation;
  lpAddress?: FieldCitation;
  lpCapitalCommitment?: FieldCitation;
  lpUnpaidCapitalCommitment?: FieldCitation;
  lpPercentageInterest?: FieldCitation;
  lpIsErisa?: FieldCitation;
  lpIsTaxExempt?: FieldCitation;
  lpIsNonUs?: FieldCitation;
  lpUbtiBlockerElection?: FieldCitation;
  lpEciBlockerElection?: FieldCitation;
  lpIsGovernmentPlan?: FieldCitation;
  lpIsBhcPartner?: FieldCitation;
  lpIsAffiliatedInvestor?: FieldCitation;
}
