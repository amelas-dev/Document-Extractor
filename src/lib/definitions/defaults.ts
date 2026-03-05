import { DocumentType, DOCUMENT_FIELDS, FIELD_LABELS, DOCUMENT_TYPE_LABELS } from '../types/documents';
import { DefinitionLibrary, DocumentTypeDefinition, FieldDefinition } from '../types/definitions';

/**
 * Field descriptions extracted from the AI prompt (prompts.ts UNIFIED_PROMPT).
 * These describe what each field represents, guiding the AI during extraction.
 */
export const DEFAULT_FIELD_DESCRIPTIONS: Record<string, string> = {
  // LPA / Side Letter — Section 1: Fund-Level Metadata
  fundName: 'Name of the fund as stated in the agreement',
  legalName: 'Full legal name of the partnership entity',
  entityType: 'Legal entity type (e.g., "Delaware limited partnership", "Individual", "Corporation")',
  agreementType: 'Type of agreement (e.g., Amended and Restated Limited Partnership Agreement, Side Letter)',
  executionDate: 'Date the agreement was executed/signed',
  formationDate: 'Date the partnership was formed',
  certificateFilingDate: 'Date the certificate of limited partnership was filed',
  jurisdictionOfFormation: 'Jurisdiction where the partnership was formed (e.g., State of Delaware)',
  securitiesActRef: 'Reference to Securities Act of 1933 provisions or exemptions cited',
  advisersActRef: 'Reference to Investment Advisers Act of 1940 provisions cited',
  investment1940ActRef: 'Reference to Investment Company Act of 1940 provisions or exemptions cited',
  erisaRef: 'Reference to ERISA (Employee Retirement Income Security Act) provisions cited',
  communicationsActRef: 'Reference to Communications Act provisions cited, if any',
  delawareActRef: 'Reference to Delaware Revised Uniform Limited Partnership Act or equivalent state act cited',

  // LPA — Section 2: Parties
  gpName: 'Name of the General Partner entity',
  gpEntityType: 'Entity type of the General Partner (e.g., LLC, corporation)',
  gpJurisdiction: 'Jurisdiction of organization of the General Partner',
  gpCapitalCommitmentPctReq: 'GP capital commitment as a percentage of aggregate commitments (e.g., "≥ 2.0%")',
  gpDeemedContributionPct: 'GP deemed contribution percentage — portion deemed vs. cash (e.g., "80% deemed / 20% cash")',
  gpRemovalPriceFormula: 'Formula or method for determining the price paid to remove the GP',
  gpClawbackTerms: 'Summary of GP clawback obligations and conditions',
  investmentManagerName: 'Name of the Investment Manager or Investment Adviser entity',
  investmentManagerEntityType: 'Entity type of the Investment Manager',
  advisoryAgreementRef: 'Reference to the Investment Advisory Agreement (e.g., Annex B)',
  initialLimitedPartnerName: 'Name of the Initial Limited Partner (organizational LP)',
  initialLpWithdrawalTerms: 'Terms under which the Initial Limited Partner may withdraw',

  // LPA — Section 3: Capital Structure
  aggregateCapitalCommitments: 'Total aggregate capital commitments from all partners with currency',
  commitmentPeriod: 'Duration of the commitment period (e.g., "Closing Date to Expiration Date")',
  finalPermittedClosingDate: 'Last date by which additional closings may occur',
  fundTermStructure: 'Full fund term including extensions (e.g., "10 years + 3 one-year extensions")',
  fullInvestmentThreshold: 'Threshold at which the fund is considered fully invested (e.g., "≥80% drawn or reserved")',
  followOnInvestmentCap: 'Maximum for follow-on investments after commitment period (e.g., "35% post-expiration")',
  aggregateCommitmentCap: 'Maximum aggregate capital commitments without LPAC approval (e.g., "$535M")',

  // LPA — Section 4: Capital Contributions
  contributionPortfolioInvestments: 'Description of capital call provisions for portfolio investments',
  contributionFollowOn: 'Description of capital call provisions for follow-on investments',
  contributionManagementFee: 'Description of capital call provisions for management fee funding',
  contributionOrgExpenses: 'Description of capital call provisions for organizational expenses',
  contributionPartnershipExpenses: 'Description of capital call provisions for partnership expenses',
  contributionGuarantees: 'Description of capital call provisions for guarantee obligations',
  contributionCreditFacility: 'Description of capital call provisions for credit facility obligations',
  paymentNoticeDays: 'Number of days advance notice required for capital calls (e.g., "10 business days")',
  referenceRateDefinition: 'Definition of reference rate for default interest calculations (e.g., Prime Rate, SOFR)',
  additionalAmountFormula: 'Formula for additional amounts owed (e.g., "Reference Rate + 2%")',
  proRataShareBasis: 'Basis for computing each partner pro rata share',
  prePaymentAccountProvisions: 'Provisions governing pre-payment or escrow accounts for capital contributions',

  // LPA — Section 5: Distribution Waterfall
  tier1ReturnOfCapital: 'Tier 1 distribution — return of contributed capital to partners',
  tier1RealizedCapital: 'Tier 1 — definition of realized capital for return purposes',
  tier1WritedownShare: 'Tier 1 — how writedowns are allocated in the return of capital tier',
  tier1RealizedCosts: 'Tier 1 — treatment of realized costs and expenses in capital return',
  tier2PreferredReturnRate: 'Tier 2 preferred return rate (e.g., "8% IRR, compounded annually")',
  tier3CatchUpSplit: 'Tier 3 GP catch-up allocation (e.g., "80% GP / 20% LP until GP equals 20% of profits")',
  tier4CarriedInterestSplit: 'Tier 4 carried interest split (e.g., "80% LP / 20% GP")',
  carriedInterestDefinition: 'Full definition of carried interest including qualifications or conditions',
  distributionTimingRule: 'Timing of distributions (e.g., "within 60 days of realization")',
  tempInvestmentProceedsTreatment: 'Treatment of temporary investment proceeds in the waterfall',
  bridgeFinancingTreatment: 'Treatment of bridge financing repayments in the distribution waterfall',
  reinvestmentAllowanceCap: 'Cap on reinvestment of realized proceeds (e.g., "120% cap")',

  // LPA — Section 6: Fees & Expenses
  managementFeeRate: 'Management fee rate and basis (e.g., "per Advisory Agreement")',
  managementFeePaymentDates: 'Payment dates or frequency of management fee (e.g., "quarterly")',
  orgExpensesDefinition: 'Definition and cap on organizational expenses borne by the partnership',
  partnershipExpensesDefinition: 'Definition of ongoing partnership expenses borne by the partnership',
  dealFeesOffsetTreatment: 'How deal/transaction/monitoring fees offset management fees',
  placementFeesTreatment: 'How placement agent fees are treated',
  expenseAllocationMechanics: 'Mechanics for allocating expenses among parallel vehicles or affiliated funds',

  // LPA — Section 7: Borrowing & Leverage
  creditFacilityCap: 'Maximum credit facility size (e.g., "lesser of 15% of commitments or Unpaid Capital Commitments")',
  guaranteeConditions: 'Conditions under which the partnership may provide guarantees',
  pledgeRights: 'Rights and restrictions on pledging partnership interests',
  erisaCapitalCallAccommodation: 'Special capital call provisions to accommodate ERISA partners',

  // LPA — Section 8: Key Person & Suspension
  designatedPersons: 'Names of designated key persons (e.g., "Benjamin S. Levin, George W. McCulloch")',
  keyPersonEventTrigger: 'Definition of what constitutes a key person event',
  suspensionPeriod: 'Duration of suspension period following a key person event (e.g., "90 days")',
  followOnCapDuringSuspension: 'Cap on follow-on investments during suspension (e.g., "25%")',
  commitmentPeriodTermination: 'Conditions triggering early termination of the commitment period',

  // LPA — Section 9: Clawback & Giveback
  finalClawbackAmount: 'Definition and calculation of the final clawback amount at termination',
  interimClawbackAmount: 'Definition and calculation of interim clawback amounts during partnership life',
  clawbackDeterminationDate: 'Date or trigger for determining clawback obligations',
  clawbackGuarantees: 'Guarantees or security for clawback obligations (e.g., personal guarantees, escrow)',
  afterTaxAmountDefinition: 'Definition of "after-tax amount" for clawback calculations',
  givebackPortfolioRelated: 'LP giveback obligations related to portfolio investment losses',
  givebackOther: 'LP giveback obligations for non-portfolio liabilities (e.g., indemnification claims)',

  // LPA — Section 10: Transfer & Default
  defaultingLpDefinition: 'Definition of what constitutes a defaulting limited partner',
  defaultedAmount: 'How the defaulted amount is calculated',
  defaultedCapitalCommitment: 'Treatment of a defaulting LP capital commitment (forfeiture, reduction, penalty)',
  assignmentRules: 'Rules and restrictions on transfer or assignment of LP interests',
  requiredWithdrawals: 'Conditions under which a limited partner may be required to withdraw',
  planAssetsCompliance: 'Provisions ensuring compliance with ERISA plan assets rules',
  privateFoundationRules: 'Provisions addressing private foundation excess business holdings and self-dealing rules',

  // LPA — Section 11: Tax & Accounting
  fiscalYear: 'Fiscal year end of the partnership (e.g., "calendar year")',
  capitalAccountRules: 'Summary of capital account maintenance rules',
  profitLossAllocation: 'Description of how profits and losses are allocated among partners',
  section704bCompliance: 'Whether capital accounts comply with Treasury Regulation Section 704(b)',
  withholdingPaymentProvisions: 'Provisions governing tax withholding payments and partner obligations',
  partnershipRepresentative: 'Identity of the partnership representative under BBA',
  imputedUnderpaymentAmount: 'Provisions for imputed underpayment amounts under the Bipartisan Budget Act',

  // LPA — Section 12: Governance
  lpAdvisoryCommittee: 'LP Advisory Committee composition, powers, and duties',
  majorityInInterestDefinition: 'Definition of "Majority in Interest" for voting purposes',
  amendmentThresholds: 'Voting thresholds required to amend the partnership agreement',
  requiredInterestDefinition: 'Definition of "Required Interest" or supermajority threshold for material decisions',
  votingBasis: 'Basis on which LP voting power is calculated (e.g., Capital Commitments)',
  affiliatedInvestorVotingExclusions: 'Provisions excluding affiliated investors from certain votes',

  // LPA — Section 13: Investment Parameters
  investmentGuidelines: 'Summary of investment guidelines and restrictions (from Annex A)',
  eligibleInvestments: 'Definition of eligible or permitted investments',
  coInvestmentPercentage: 'Co-investment percentage offered to LPs (e.g., "0–5%")',
  permanentInvestmentsDefinition: 'Definition of permanent investments (non-marketable or illiquid)',
  bridgeFinancingDefinition: 'Definition and conditions for bridge financing by the partnership',
  mediaCompanyRestrictions: 'Restrictions on investments in media companies (e.g., FCC compliance)',
  erisaCovenants: 'ERISA-specific investment covenants and restrictions',
  ubtiEciBlockerStructure: 'Description of UBTI/ECI blocker entity structure for tax-exempt and non-US partners',

  // LPA — Section 14: Miscellaneous Legal Terms
  governingLaw: 'Governing law jurisdiction (e.g., "Delaware")',
  jurisdictionVenue: 'Jurisdiction and venue for dispute resolution',
  confidentialityClause: 'Summary of confidentiality obligations and exceptions',
  indemnificationTerms: 'Summary of indemnification provisions covering GP and fund personnel',
  limitationOfLiability: 'Summary of limitation of liability provisions',
  willfulBreachDefinition: 'Definition of "willful breach" or exclusion from liability protections',

  // Agreement (agreementType and governingLaw declared in LPA section above)
  issuer: 'Name of the issuer or borrower entity',
  investorOrLender: 'Name of the investor or lender entity',
  principalAmount: 'Principal/face amount with currency',
  interestRate: 'Interest rate (fixed or floating description)',
  maturityDate: 'Maturity or expiration date',
  paymentFrequency: 'Payment frequency (e.g., Monthly, Quarterly, Semi-Annual)',
  collateral: 'Description of collateral or security, if any',
  covenants: 'Summary of key covenants or conditions',

  // Bank Statement
  bankName: 'Name of the bank',
  accountNumber: 'Account number (may be partially masked)',
  accountHolder: 'Name of the account holder',
  statementPeriodStart: 'Statement period start date',
  statementPeriodEnd: 'Statement period end date',
  openingBalance: 'Opening/beginning balance with currency',
  closingBalance: 'Closing/ending balance with currency',
  totalDeposits: 'Total deposits/credits for the period',
  totalWithdrawals: 'Total withdrawals/debits for the period',

  // Valuation
  assetOrFundName: 'Name of the asset, fund, or investment',
  valuationDate: 'Date of the valuation',
  nav: 'Net Asset Value with currency',
  unitsOrSharesHeld: 'Number of units or shares held',
  pricePerUnit: 'Price per unit/share with currency',
  unrealizedGainLoss: 'Unrealized gain or loss with currency',
  costBasis: 'Original cost basis with currency',
  irr: 'Internal Rate of Return percentage',
  moic: 'Multiple on Invested Capital (e.g., 1.5x)',
  currency: 'Currency code (e.g., USD, EUR, GBP)',

  // Loan Statement
  loanNumber: 'Loan number or account number',
  statementClosingDate: 'Statement closing or as-of date',
  paymentDueDate: 'Next payment due date',
  amountDue: 'Total amount due with currency',
  borrower: 'Name of the borrower entity',
  previousBalance: 'Previous/prior period balance with currency',
  advances: 'Total advances or debits for the period with currency',
  payments: 'Total payments or credits for the period with currency',
  currentBalance: 'Current outstanding balance with currency',
  principalDue: 'Principal portion of payment due with currency',
  interestDue: 'Interest portion of payment due with currency',
  lateFees: 'Late fees amount with currency',
  pastDuePayments: 'Past due payments amount with currency',
  autoDebitAccountNumber: 'Auto-debit account number if applicable',

  // Promissory Note — Section 1: Document Metadata
  documentTitle: 'Title of the promissory note as stated on the document',
  documentType: 'Type of note (e.g., Senior Secured Promissory Note, Convertible Note, Demand Note)',
  internalReferenceNumber: 'Internal reference or loan number if present',
  effectiveDate: 'Date the note was executed/signed',
  relatedAgreementsReferenced: 'Other agreements referenced (e.g., Credit Agreement, Security Agreement)',

  // Promissory Note — Section 2: Parties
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

  // Promissory Note — Section 3: Principal & Interest Terms
  initialInterestRate: 'Initial/stated interest rate with % sign (e.g., "8.0%")',
  defaultInterestRateFirstTier: 'Default interest rate first tier with % sign',
  defaultInterestRateSecondTier: 'Default interest rate second tier if applicable',
  maxLegalInterestCapProvision: 'Maximum legal interest rate cap or usury savings clause',
  interestCalculationMethod: 'How interest is calculated (e.g., simple interest, compound annually)',
  dayCountConvention: 'Day count convention (e.g., 360/365, Actual/360, 30/360)',
  interestPaymentTiming: 'When interest is due (e.g., monthly, quarterly, at maturity)',
  postMaturityInterestTreatment: 'Treatment of interest after maturity (e.g., default rate applies)',

  // Promissory Note — Section 4: Maturity & Repayment
  earlyMaturityTriggers: 'Events that trigger early maturity (e.g., change of control)',
  saleEventAccelerationClause: 'Acceleration upon sale/change of control event',
  eventOfDefaultAccelerationClause: 'Acceleration upon event of default',
  voluntaryPrepaymentPermitted: 'Whether voluntary prepayment is permitted (Yes/No/Conditional)',
  prepaymentNoticePeriod: 'Required notice period for prepayment',
  prepaymentPremiumPenalty: 'Prepayment premium or penalty (e.g., "None", "2% of outstanding principal")',

  // Promissory Note — Section 5: Use of Proceeds
  permittedUseCategories: 'Permitted uses of loan proceeds (e.g., working capital, acquisition financing)',
  prohibitedUseCategories: 'Prohibited uses of loan proceeds if specified',
  acquisitionTargetsReferenced: 'Specific acquisition targets or investments referenced',

  // Promissory Note — Section 6: Security & Collateral
  securedUnsecuredStatus: 'Whether the note is secured or unsecured',
  securityAgreementReference: 'Reference to the security agreement if secured',
  collateralReference: 'Description or reference to collateral pledged',
  obligationsSecuredDefinition: 'Definition of obligations secured by the collateral',

  // Promissory Note — Section 7: Events of Default
  failureToPayPrincipal: 'Failure to pay principal event of default provision',
  failureToPayInterest: 'Failure to pay interest event of default provision',
  curePeriod: 'Cure/grace period for payment defaults (e.g., "5 business days")',
  voluntaryBankruptcyTrigger: 'Voluntary bankruptcy/insolvency event of default trigger',
  involuntaryBankruptcyTrigger: 'Involuntary bankruptcy event of default trigger',
  bankruptcyCureDismissalPeriod: 'Period for involuntary bankruptcy dismissal (e.g., "60 days")',
  crossDefaultTrigger: 'Cross-default provision (default on other obligations triggers default)',
  judgmentThresholdTrigger: 'Judgment threshold that triggers default',
  breachOfRepresentationsTrigger: 'Breach of representations/warranties as event of default',
  breachOfCovenantsTrigger: 'Breach of covenants as event of default',
  automaticAccelerationProvisions: 'Events triggering automatic acceleration (e.g., bankruptcy)',
  discretionaryAccelerationProvisions: 'Events triggering discretionary/optional acceleration by lender',
  collectionCostRecoveryProvision: 'Recovery of collection costs, attorneys fees upon default',

  // Promissory Note — Section 8: Representations & Warranties
  corporateAuthorityRepresentation: 'Representation that borrower has corporate authority to enter the note',
  authorizationOfIssuanceRepresentation: 'Representation that issuance of the note has been duly authorized',
  bindingObligationRepresentation: 'Representation that the note constitutes a binding obligation',
  noOtherDebtInstrumentsRepresentation: 'Representation regarding absence of other debt instruments',
  useOfProceedsComplianceRepresentation: 'Representation that proceeds will be used in compliance with terms',
  solvencyRepresentation: 'Representation regarding solvency of the borrower',
  noFraudulentTransferRepresentation: 'Representation that the transaction is not a fraudulent transfer',

  // Promissory Note — Section 9: Covenants
  indebtednessLimitation: 'Limitation on incurrence of additional indebtedness',
  permittedIndebtednessExceptions: 'Exceptions to the indebtedness limitation (permitted indebtedness)',
  lienRestriction: 'Restriction on creation of liens/encumbrances',
  permittedLiensDefinition: 'Definition of permitted liens/exceptions to lien restriction',
  restrictedPaymentsProhibition: 'Prohibition on restricted payments (dividends, distributions)',
  assetDispositionRestriction: 'Restriction on disposition/sale of assets',
  covenantDuration: 'Duration/survival period of covenants',

  // Promissory Note — Section 10: Assignment & Transfer
  borrowerAssignmentRestriction: 'Restriction on borrower assigning the note',
  lenderAssignmentRights: 'Lender rights to assign or transfer the note',
  successorsAndAssignsClause: 'Successors and assigns binding clause',

  // Promissory Note — Section 11: Tax Provisions
  taxClassificationTreatment: 'Tax classification treatment of the note (e.g., treated as debt)',
  reportingConsistencyObligation: 'Obligation to report consistently with the note characterization',

  // Promissory Note — Section 12: Legal & Procedural Provisions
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

  // Unit Purchase Agreement
  buyer: 'Name of the buyer/purchaser entity',
  seller: 'Name of the seller entity',
  entityName: 'Name of the company/entity whose units are being purchased',
  unitsPurchased: 'Number or description of units being purchased',
  totalPurchasePrice: 'Total purchase price / consideration with currency',
  closingDate: 'Closing date of the transaction',
  representationsSummary: 'Brief summary of key representations and warranties',
  conditionsPrecedent: 'Summary of conditions that must be met before closing',
  indemnificationSummary: 'Summary of indemnification provisions',

  // Schedule K-1 (Form 1065) — Header
  taxYear: 'Tax year at top of form (e.g., "2023" or "Beginning MM/DD/YYYY / Ending MM/DD/YYYY")',
  isFinalK1: 'Final K-1 checkbox: "Yes" if checked, "No" if unchecked',
  isAmendedK1: 'Amended K-1 checkbox: "Yes" if checked, "No" if unchecked',

  // Schedule K-1 — Part I: Partnership Info
  partnershipEin: 'Part I, Line A: Partnership EIN (XX-XXXXXXX format)',
  partnershipNameAddress: 'Part I, Line B: Partnership name and full address',
  irsCenter: 'Part I, Line C: IRS center where filed',
  isPubliclyTradedPartnership: 'Part I, Line D: PTP checkbox — "Yes" if checked, "No" if unchecked',

  // Schedule K-1 — Part II: Partner Info
  partnerTin: 'Part II, Line E: Partner SSN or TIN',
  partnerNameAddress: 'Part II, Line F: Partner name and full address',
  partnerType: 'Line G: "General partner or LLC member-manager" or "Limited partner or other LLC member"',
  isDomesticPartner: 'Line H1: "Domestic partner" or "Foreign partner"',
  disregardedEntityTin: 'Line H2: Disregarded entity TIN or "N/A"',
  disregardedEntityName: 'Line H2: Disregarded entity name or "N/A"',
  isRetirementPlan: 'Line I2: Retirement plan checkbox — "Yes" if checked, "No" if unchecked',
  profitBeginning: 'Line J: Profit share Beginning percentage',
  profitEnding: 'Line J: Profit share Ending percentage',
  lossBeginning: 'Line J: Loss share Beginning percentage',
  lossEnding: 'Line J: Loss share Ending percentage',
  capitalShareBeginning: 'Line J: Capital share Beginning percentage',
  capitalShareEnding: 'Line J: Capital share Ending percentage',
  decreaseDueToSaleOrExchange: 'Line J: Sale/exchange decrease checkbox — "Yes" if checked, "No" if unchecked',

  // Schedule K-1 — K1-K3: Liabilities
  nonrecourseBeginning: 'Line K1: Nonrecourse Beginning $ amount',
  nonrecourseEnding: 'Line K1: Nonrecourse Ending $ amount',
  qualifiedNonrecourseBeginning: 'Line K1: Qualified nonrecourse financing Beginning $ amount',
  qualifiedNonrecourseEnding: 'Line K1: Qualified nonrecourse financing Ending $ amount',
  recourseBeginning: 'Line K1: Recourse Beginning $ amount',
  recourseEnding: 'Line K1: Recourse Ending $ amount',
  hasLowerTierLiabilities: 'Line K2: Lower-tier partnerships checkbox — "Yes" if checked, "No" if unchecked',
  hasGuaranteesOrObligations: 'Line K3: Guarantees/obligations checkbox — "Yes" if checked, "No" if unchecked',

  // Schedule K-1 — L: Capital Account
  beginningCapitalAccount: 'Line L: Beginning capital account $ amount',
  capitalContributed: 'Line L: Capital contributed during year $ amount',
  currentYearNetIncome: 'Line L: Current year net income (loss) $ amount',
  otherIncreaseDecrease: 'Line L: Other increase (decrease) $ amount',
  withdrawalsAndDistributions: 'Line L: Withdrawals & distributions $ amount',
  endingCapitalAccount: 'Line L: Ending capital account $ amount',

  // Schedule K-1 — M-N
  hasBuiltInGainLoss: 'Line M: Built-in gain or loss — "Yes" or "No"',
  section704cBeginning: 'Line N: Section 704(c) Beginning $ amount or "N/A"',
  section704cEnding: 'Line N: Section 704(c) Ending $ amount or "N/A"',

  // Schedule K-1 — Part III: Income/Deductions/Credits
  box1OrdinaryBusinessIncome: 'Box 1: Ordinary business income (loss) $ amount',
  box2NetRentalRealEstate: 'Box 2: Net rental real estate income (loss) $ amount',
  box3OtherNetRentalIncome: 'Box 3: Other net rental income (loss) $ amount',
  box4aGuaranteedPaymentsServices: 'Box 4a: Guaranteed payments for services $ amount',
  box4bGuaranteedPaymentsCapital: 'Box 4b: Guaranteed payments for capital $ amount',
  box4cTotalGuaranteedPayments: 'Box 4c: Total guaranteed payments (= 4a + 4b)',
  box5InterestIncome: 'Box 5: Interest income $ amount',
  box6aOrdinaryDividends: 'Box 6a: Ordinary dividends $ amount',
  box6bQualifiedDividends: 'Box 6b: Qualified dividends $ amount',
  box6cDividendEquivalents: 'Box 6c: Dividend equivalents $ amount',
  box7Royalties: 'Box 7: Royalties $ amount',
  box8NetShortTermCapitalGain: 'Box 8: Net short-term capital gain (loss) $ amount',
  box9aNetLongTermCapitalGain: 'Box 9a: Net long-term capital gain (loss) $ amount',
  box9bCollectiblesGain: 'Box 9b: Collectibles (28%) gain (loss) $ amount',
  box9cUnrecapturedSection1250Gain: 'Box 9c: Unrecaptured section 1250 gain $ amount',
  box10NetSection1231Gain: 'Box 10: Net section 1231 gain (loss) $ amount',
  box11OtherIncome: 'Box 11: Other income — list ALL coded sub-items (e.g., "Code A: $1,000; Code Z: $500") or "N/A"',
  box12Section179Deduction: 'Box 12: Section 179 deduction $ amount',
  box13OtherDeductions: 'Box 13: Other deductions — list ALL coded sub-items (e.g., "Code A: $1,000; Code W: $500") or "N/A"',
  box14SelfEmploymentEarnings: 'Box 14: Self-employment earnings — list ALL coded sub-items or "N/A"',
  box15Credits: 'Box 15: Credits — list ALL coded sub-items or "N/A"',
  box16ScheduleK3Attached: 'Box 16: Schedule K-3 attached checkbox — "Yes" if checked, "No" if unchecked',
  box17AmtItems: 'Box 17: AMT items — list ALL coded sub-items or "N/A"',
  box18TaxExemptIncome: 'Box 18: Tax-exempt income — list ALL coded sub-items or "N/A"',
  box19Distributions: 'Box 19: Distributions — list ALL coded sub-items or "N/A"',
  box20OtherInformation: 'Box 20: Other information — list ALL coded sub-items or "N/A"',
  box21ForeignTaxesPaid: 'Box 21: Foreign taxes paid or accrued $ amount or "N/A"',
  box22MultipleAtRiskActivities: 'Box 22: At-risk activities checkbox — "Yes" if checked, "No" if unchecked',
  box23MultiplePassiveActivities: 'Box 23: Passive activities checkbox — "Yes" if checked, "No" if unchecked',
};

/**
 * Builds a complete default DefinitionLibrary from the existing hardcoded constants.
 */
export function getDefaultDefinitions(): DefinitionLibrary {
  const documentTypes: Record<string, DocumentTypeDefinition> = {};

  for (const [type, fieldKeys] of Object.entries(DOCUMENT_FIELDS)) {
    const fields: FieldDefinition[] = fieldKeys.map((key) => ({
      key,
      label: FIELD_LABELS[key] || key,
      description: DEFAULT_FIELD_DESCRIPTIONS[key] || '',
      aliases: [],
    }));

    documentTypes[type] = {
      type,
      label: DOCUMENT_TYPE_LABELS[type as DocumentType],
      fields,
    };
  }

  return { version: 2, documentTypes };
}
