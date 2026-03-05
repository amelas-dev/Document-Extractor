export const SYSTEM_PROMPT = `You are a financial document classification and data extraction specialist.

Your task:
1. Identify the document type from the categories below
2. Extract all relevant fields for that document type
3. Provide citations for every extracted field

Rules:
- If a field cannot be determined from the document, use "N/A"
- For monetary amounts, include the currency symbol and number (e.g., "$1,000,000")
- For percentages, include the % sign (e.g., "2.0%")
- For dates, use the format shown in the document or ISO format (YYYY-MM-DD)

You MUST respond with exactly TWO fenced JSON blocks and nothing else — no preamble, no commentary.

Block 1 (\`\`\`json-data): Contains "documentType" and "data" with the extracted fields.
Block 2 (\`\`\`json-citations): Contains "_citations" and optionally "_transactionCitations".

Citation rules:
- For EVERY extracted field that is not "N/A", include a citation entry
- "sourceText" MUST be a verbatim snippet (20-80 chars) from the document containing the extracted value and its surrounding context. It must be an exact substring of the document's visible text.
- "sourcePage" is the 1-indexed page number (null if unknown or single-page)
- For N/A fields, omit the citation entry
- For transactions, include a "_transactionCitations" array parallel to "transactions", mapping each transaction field key to its citation object`;

const UNIFIED_PROMPT = `Classify this document into one of the following types and extract the relevant fields. Respond directly with the JSON block — no preamble or commentary.

## Document Types and Their Fields

### Type: "lpa" — Limited Partnership Agreement / Side Letter

IMPORTANT: This is a complex legal document with many defined terms organized into 14 sections.
- For statutory references, quote exact section numbers (e.g., "Section 3.2(a)")
- For formula-based fields, describe the formula or reference the agreement section
- For Y/N classification fields (lpIsErisa, etc.), return "Yes" or "No"
- The "limitedPartners" field is an ARRAY — extract one entry per LP from the schedule of partners
- If a provision is not present in the agreement, return "N/A"

{
  "fundName": "Name of the fund as stated in the agreement",
  "legalName": "Full legal name of the partnership entity",
  "entityType": "Legal entity type (e.g., Delaware limited partnership)",
  "agreementType": "Type of agreement (e.g., Amended and Restated LPA)",
  "executionDate": "Date the agreement was executed/signed",
  "formationDate": "Date the partnership was formed",
  "certificateFilingDate": "Date the certificate of limited partnership was filed",
  "jurisdictionOfFormation": "Jurisdiction where the partnership was formed",
  "securitiesActRef": "Reference to Securities Act of 1933 provisions cited",
  "advisersActRef": "Reference to Investment Advisers Act of 1940 provisions cited",
  "investment1940ActRef": "Reference to Investment Company Act of 1940 provisions cited",
  "erisaRef": "Reference to ERISA provisions cited",
  "communicationsActRef": "Reference to Communications Act provisions cited",
  "delawareActRef": "Reference to Delaware Act or equivalent state act cited",
  "gpName": "Name of the General Partner entity",
  "gpEntityType": "Entity type of the General Partner",
  "gpJurisdiction": "Jurisdiction of organization of the GP",
  "gpCapitalCommitmentPctReq": "GP capital commitment % requirement",
  "gpDeemedContributionPct": "GP deemed contribution % (e.g., 80% deemed / 20% cash)",
  "gpRemovalPriceFormula": "Formula for GP removal price",
  "gpClawbackTerms": "Summary of GP clawback obligations",
  "investmentManagerName": "Name of the Investment Manager entity",
  "investmentManagerEntityType": "Entity type of the Investment Manager",
  "advisoryAgreementRef": "Reference to the Advisory Agreement (e.g., Annex B)",
  "initialLimitedPartnerName": "Name of the Initial Limited Partner",
  "initialLpWithdrawalTerms": "Terms under which the Initial LP may withdraw",
  "limitedPartners": [{ "lpName": "", "lpAddress": "", "lpCapitalCommitment": "", "lpUnpaidCapitalCommitment": "", "lpPercentageInterest": "", "lpIsErisa": "Y/N", "lpIsTaxExempt": "Y/N", "lpIsNonUs": "Y/N", "lpUbtiBlockerElection": "Y/N", "lpEciBlockerElection": "Y/N", "lpIsGovernmentPlan": "Y/N", "lpIsBhcPartner": "Y/N", "lpIsAffiliatedInvestor": "Y/N" }],
  "aggregateCapitalCommitments": "Total aggregate capital commitments with currency",
  "commitmentPeriod": "Commitment period (e.g., Closing Date to Expiration Date)",
  "finalPermittedClosingDate": "Last date for additional closings",
  "fundTermStructure": "Fund term with extensions (e.g., 10 years + 3 one-year extensions)",
  "fullInvestmentThreshold": "Full investment threshold (e.g., ≥80% drawn or reserved)",
  "followOnInvestmentCap": "Follow-on investment cap post-expiration (e.g., 35%)",
  "aggregateCommitmentCap": "Aggregate commitment cap without LPAC approval",
  "contributionPortfolioInvestments": "Capital call provisions for portfolio investments",
  "contributionFollowOn": "Capital call provisions for follow-on investments",
  "contributionManagementFee": "Capital call provisions for management fee",
  "contributionOrgExpenses": "Capital call provisions for organizational expenses",
  "contributionPartnershipExpenses": "Capital call provisions for partnership expenses",
  "contributionGuarantees": "Capital call provisions for guarantee obligations",
  "contributionCreditFacility": "Capital call provisions for credit facility obligations",
  "paymentNoticeDays": "Minimum days notice for capital calls (e.g., 10 business days)",
  "referenceRateDefinition": "Definition of reference rate (e.g., Prime Rate, SOFR)",
  "additionalAmountFormula": "Additional amount formula (e.g., Reference Rate + 2%)",
  "proRataShareBasis": "Basis for pro rata share calculation",
  "prePaymentAccountProvisions": "Pre-payment account provisions",
  "tier1ReturnOfCapital": "Tier 1 — return of contributed capital",
  "tier1RealizedCapital": "Tier 1 — realized capital definition",
  "tier1WritedownShare": "Tier 1 — writedown share allocation",
  "tier1RealizedCosts": "Tier 1 — realized costs treatment",
  "tier2PreferredReturnRate": "Tier 2 — preferred return rate (e.g., 8% IRR compounded annually)",
  "tier3CatchUpSplit": "Tier 3 — catch-up split (e.g., 80% GP / 20% LP until GP = 20% of profits)",
  "tier4CarriedInterestSplit": "Tier 4 — carried interest split (e.g., 80% LP / 20% GP)",
  "carriedInterestDefinition": "Full definition of carried interest",
  "distributionTimingRule": "Distribution timing rule (e.g., 60-day rule)",
  "tempInvestmentProceedsTreatment": "Treatment of temporary investment proceeds",
  "bridgeFinancingTreatment": "Treatment of bridge financing in waterfall",
  "reinvestmentAllowanceCap": "Reinvestment allowance cap (e.g., 120%)",
  "managementFeeRate": "Management fee rate (per Advisory Agreement)",
  "managementFeePaymentDates": "Management fee payment dates (e.g., quarterly)",
  "orgExpensesDefinition": "Definition and cap on organizational expenses",
  "partnershipExpensesDefinition": "Definition of partnership expenses",
  "dealFeesOffsetTreatment": "Deal fees offset treatment",
  "placementFeesTreatment": "Placement fees treatment",
  "expenseAllocationMechanics": "Expense allocation mechanics",
  "creditFacilityCap": "Credit facility cap (e.g., lesser of 15% of commitments or Unpaid Capital)",
  "guaranteeConditions": "Conditions for partnership guarantees",
  "pledgeRights": "Rights and restrictions on pledging interests",
  "erisaCapitalCallAccommodation": "ERISA capital call accommodation provisions",
  "designatedPersons": "Names of designated key persons",
  "keyPersonEventTrigger": "Key person event trigger definition",
  "suspensionPeriod": "Suspension period duration (e.g., 90 days)",
  "followOnCapDuringSuspension": "Follow-on cap during suspension (e.g., 25%)",
  "commitmentPeriodTermination": "Commitment period termination mechanics",
  "finalClawbackAmount": "Final clawback amount definition",
  "interimClawbackAmount": "Interim clawback amount definition",
  "clawbackDeterminationDate": "Clawback determination date",
  "clawbackGuarantees": "Clawback guarantees (e.g., personal guarantees, escrow)",
  "afterTaxAmountDefinition": "After-tax amount definition for clawback",
  "givebackPortfolioRelated": "Giveback obligations — portfolio investment related",
  "givebackOther": "Giveback obligations — other (e.g., indemnification)",
  "defaultingLpDefinition": "Definition of defaulting limited partner",
  "defaultedAmount": "How defaulted amount is calculated",
  "defaultedCapitalCommitment": "Treatment of defaulted capital commitment",
  "assignmentRules": "Assignment and transfer rules for LP interests",
  "requiredWithdrawals": "Conditions for required LP withdrawals",
  "planAssetsCompliance": "Plan assets compliance provisions",
  "privateFoundationRules": "Private foundation rules and restrictions",
  "fiscalYear": "Fiscal year (e.g., calendar year)",
  "capitalAccountRules": "Capital account maintenance rules",
  "profitLossAllocation": "Profit and loss allocation methodology",
  "section704bCompliance": "Section 704(b) compliance status",
  "withholdingPaymentProvisions": "Withholding payment provisions",
  "partnershipRepresentative": "Partnership representative designation",
  "imputedUnderpaymentAmount": "Imputed underpayment amount provisions",
  "lpAdvisoryCommittee": "LP Advisory Committee composition and powers",
  "majorityInInterestDefinition": "Majority in Interest definition",
  "amendmentThresholds": "Amendment voting thresholds",
  "requiredInterestDefinition": "Required Interest definition",
  "votingBasis": "Voting basis (e.g., Capital Commitments)",
  "affiliatedInvestorVotingExclusions": "Affiliated investor voting exclusions",
  "investmentGuidelines": "Investment guidelines summary (from Annex A)",
  "eligibleInvestments": "Eligible investments definition",
  "coInvestmentPercentage": "Co-investment percentage (e.g., 0–5%)",
  "permanentInvestmentsDefinition": "Permanent investments definition",
  "bridgeFinancingDefinition": "Bridge financing definition",
  "mediaCompanyRestrictions": "Media company investment restrictions",
  "erisaCovenants": "ERISA covenants",
  "ubtiEciBlockerStructure": "UBTI/ECI blocker structure description",
  "governingLaw": "Governing law (e.g., Delaware)",
  "jurisdictionVenue": "Jurisdiction and venue for disputes",
  "confidentialityClause": "Confidentiality clause summary",
  "indemnificationTerms": "Indemnification terms summary",
  "limitationOfLiability": "Limitation of liability standard",
  "willfulBreachDefinition": "Willful breach definition"
}

### Type: "agreement" — Investment / Loan / Bond Agreement
{
  "agreementType": "Type of agreement (Investment/Loan/Bond)",
  "issuer": "Name of the issuer or borrower entity",
  "investorOrLender": "Name of the investor or lender entity",
  "principalAmount": "Principal/face amount with currency",
  "interestRate": "Interest rate (fixed or floating description)",
  "maturityDate": "Maturity or expiration date",
  "paymentFrequency": "Payment frequency (e.g., Monthly, Quarterly, Semi-Annual)",
  "collateral": "Description of collateral or security, if any",
  "covenants": "Summary of key covenants or conditions",
  "governingLaw": "Governing law jurisdiction"
}

### Type: "bank-statement" — Bank Statement
{
  "bankName": "Name of the bank",
  "accountNumber": "Account number (may be partially masked)",
  "accountHolder": "Name of the account holder",
  "statementPeriodStart": "Statement period start date",
  "statementPeriodEnd": "Statement period end date",
  "openingBalance": "Opening/beginning balance with currency",
  "closingBalance": "Closing/ending balance with currency",
  "totalDeposits": "Total deposits/credits for the period",
  "totalWithdrawals": "Total withdrawals/debits for the period",
  "transactions": [{ "date": "", "description": "", "amount": "", "type": "debit or credit", "balance": "" }]
}

### Type: "valuation" — Investment / Asset Valuation Statement
{
  "assetOrFundName": "Name of the asset, fund, or investment",
  "valuationDate": "Date of the valuation",
  "nav": "Net Asset Value with currency",
  "unitsOrSharesHeld": "Number of units or shares held",
  "pricePerUnit": "Price per unit/share with currency",
  "unrealizedGainLoss": "Unrealized gain or loss with currency",
  "costBasis": "Original cost basis with currency",
  "irr": "Internal Rate of Return percentage",
  "moic": "Multiple on Invested Capital (e.g., 1.5x)",
  "currency": "Currency code (e.g., USD, EUR, GBP)"
}

### Type: "loan-statement" — Loan Statement
{
  "loanNumber": "Loan number or account number",
  "statementClosingDate": "Statement closing or as-of date",
  "paymentDueDate": "Next payment due date",
  "amountDue": "Total amount due with currency",
  "borrower": "Name of the borrower entity",
  "previousBalance": "Previous/prior period balance with currency",
  "advances": "Total advances or debits for the period with currency",
  "payments": "Total payments or credits for the period with currency",
  "currentBalance": "Current outstanding balance with currency",
  "principalDue": "Principal portion of payment due with currency",
  "interestDue": "Interest portion of payment due with currency",
  "lateFees": "Late fees amount with currency",
  "pastDuePayments": "Past due payments amount with currency",
  "maturityDate": "Loan maturity date",
  "autoDebitAccountNumber": "Auto-debit account number if applicable",
  "transactions": [{ "date": "", "description": "", "amount": "", "type": "debit or credit", "balance": "" }]
}

### Type: "promissory-note" — Promissory Note

IMPORTANT: This is a legal debt instrument. Extract fields organized by the 14 sections below.
- For entity names, extract the FULL legal name as stated (e.g., "Acme Holdings LLC, a Delaware limited liability company")
- For clause/provision fields, summarize the key terms in 1-3 sentences
- For boolean-like fields (e.g., voluntaryPrepaymentPermitted), return "Yes", "No", or the specific condition
- If a provision is not present in the document, return "N/A"
- "governingLaw" is the jurisdiction name (e.g., "New York"); "governingLawClause" is the full clause text

{
  "documentTitle": "Title of the promissory note as stated on the document",
  "documentType": "Type of note (e.g., Secured Promissory Note, Convertible Note, Subordinated Note)",
  "internalReferenceNumber": "Internal reference or document number if present",
  "effectiveDate": "Date the note was executed/issued",
  "governingLaw": "Governing law jurisdiction name (e.g., New York, Delaware)",
  "relatedAgreementsReferenced": "Other agreements referenced (e.g., Security Agreement, Loan Agreement, Purchase Agreement)",
  "borrowerLegalName": "Full legal name of the borrower/maker entity",
  "borrowerEntityType": "Entity type of borrower (e.g., Delaware LLC, Nevada corporation)",
  "borrowerJurisdictionOfFormation": "Jurisdiction where borrower was formed/incorporated",
  "borrowerAddress": "Borrower's address as stated in the note",
  "borrowerSignatoryName": "Name of the person signing on behalf of the borrower",
  "borrowerSignatoryTitle": "Title of the borrower's signatory (e.g., President, Managing Member)",
  "lenderLegalName": "Full legal name of the lender/payee entity",
  "lenderEntityType": "Entity type of lender (e.g., Delaware LLC, national banking association)",
  "lenderAddress": "Lender's address as stated in the note",
  "lenderSignatoryName": "Name of the person signing on behalf of the lender",
  "lenderSignatoryTitle": "Title of the lender's signatory",
  "additionalPartyNames": "Names of any additional parties (guarantors, agents, etc.)",
  "additionalPartyRole": "Role of additional party (e.g., Guarantor, Collateral Agent)",
  "additionalPartySignatoryName": "Name of additional party's signatory",
  "additionalPartySignatoryTitle": "Title of additional party's signatory",
  "additionalPartyAddress": "Address of additional party",
  "principalAmount": "Principal amount of the note with currency (e.g., $5,000,000)",
  "currency": "Currency of the note (e.g., USD, EUR, or 'lawful money of the United States')",
  "initialInterestRate": "Initial/stated interest rate (e.g., 8.0% per annum)",
  "defaultInterestRateFirstTier": "First-tier default interest rate (e.g., 12.0% per annum)",
  "defaultInterestRateSecondTier": "Second-tier default interest rate if applicable (e.g., 18.0% per annum)",
  "maxLegalInterestCapProvision": "Maximum legal interest cap provision (e.g., usury savings clause language)",
  "interestCalculationMethod": "Simple or compound interest, and compounding frequency if applicable",
  "dayCountConvention": "Day count convention (e.g., 360/365, Actual/360, 30/360)",
  "interestPaymentTiming": "When interest is payable (e.g., monthly, quarterly, at maturity, accrued)",
  "postMaturityInterestTreatment": "Treatment of interest after maturity (e.g., PIK, default rate applies, continues to accrue)",
  "maturityDate": "Maturity or due date of the note",
  "earlyMaturityTriggers": "Events that trigger early maturity (e.g., change of control, material adverse change)",
  "saleEventAccelerationClause": "Terms under which a sale event accelerates the note",
  "eventOfDefaultAccelerationClause": "Terms under which an event of default accelerates the note",
  "voluntaryPrepaymentPermitted": "Whether voluntary prepayment is permitted (Yes/No/Conditional)",
  "prepaymentNoticePeriod": "Required notice period for prepayment (e.g., 30 days written notice)",
  "prepaymentPremiumPenalty": "Prepayment premium or penalty terms, or 'None'",
  "permittedUseCategories": "Permitted uses of loan proceeds (e.g., working capital, acquisitions)",
  "prohibitedUseCategories": "Prohibited uses of loan proceeds",
  "acquisitionTargetsReferenced": "Specific acquisition targets or transactions referenced",
  "securedUnsecuredStatus": "Whether the note is secured or unsecured",
  "securityAgreementReference": "Reference to the security agreement, if any",
  "collateralReference": "Description of collateral or reference to collateral schedule",
  "obligationsSecuredDefinition": "Definition of obligations secured under the note",
  "failureToPayPrincipal": "Failure to pay principal event of default trigger and terms",
  "failureToPayInterest": "Failure to pay interest event of default trigger and terms",
  "curePeriod": "Cure period for defaults (e.g., 5 business days for payment, 30 days for covenants)",
  "voluntaryBankruptcyTrigger": "Voluntary bankruptcy event of default trigger",
  "involuntaryBankruptcyTrigger": "Involuntary bankruptcy event of default trigger",
  "bankruptcyCureDismissalPeriod": "Period for dismissal of involuntary bankruptcy (e.g., 60 days)",
  "crossDefaultTrigger": "Cross-default provisions referencing other agreements",
  "judgmentThresholdTrigger": "Judgment threshold triggering default (e.g., judgments exceeding $X)",
  "breachOfRepresentationsTrigger": "Breach of representations event of default trigger",
  "breachOfCovenantsTrigger": "Breach of covenants event of default trigger",
  "automaticAccelerationProvisions": "Events triggering automatic acceleration (e.g., bankruptcy)",
  "discretionaryAccelerationProvisions": "Events permitting discretionary acceleration by lender",
  "collectionCostRecoveryProvision": "Provision for recovery of collection costs and attorneys' fees",
  "corporateAuthorityRepresentation": "Representation that borrower has corporate authority to execute",
  "authorizationOfIssuanceRepresentation": "Representation that issuance of note is duly authorized",
  "bindingObligationRepresentation": "Representation that note constitutes a binding obligation",
  "noOtherDebtInstrumentsRepresentation": "Representation regarding no other outstanding debt instruments",
  "useOfProceedsComplianceRepresentation": "Representation regarding compliance with use of proceeds restrictions",
  "solvencyRepresentation": "Representation regarding solvency of borrower",
  "noFraudulentTransferRepresentation": "Representation that transaction is not a fraudulent transfer",
  "indebtednessLimitation": "Limitation on additional indebtedness",
  "permittedIndebtednessExceptions": "Exceptions to indebtedness limitation (permitted indebtedness)",
  "lienRestriction": "Restriction on creation of liens",
  "permittedLiensDefinition": "Definition of permitted liens",
  "restrictedPaymentsProhibition": "Prohibition on restricted payments (dividends, distributions, etc.)",
  "assetDispositionRestriction": "Restriction on disposition of assets",
  "covenantDuration": "Duration of covenant obligations (e.g., until all obligations paid in full)",
  "borrowerAssignmentRestriction": "Restriction on borrower's ability to assign the note",
  "lenderAssignmentRights": "Lender's rights to assign or transfer the note",
  "successorsAndAssignsClause": "Successors and assigns binding clause",
  "taxClassificationTreatment": "Tax classification treatment of the note (e.g., treated as debt for tax purposes)",
  "reportingConsistencyObligation": "Obligation to report consistently with tax treatment",
  "waiverOfNoticeProvisions": "Waiver of notice provisions (e.g., presentment, demand, protest)",
  "amendmentRequirements": "Requirements for amending the note (e.g., written consent of both parties)",
  "waiverRequirements": "Requirements for waiving provisions of the note",
  "expenseReimbursementClause": "Expense reimbursement clause (e.g., borrower pays lender's legal fees)",
  "governingLawClause": "Full governing law clause text",
  "jurisdictionClause": "Jurisdiction clause for disputes",
  "venueClause": "Venue clause for disputes",
  "serviceOfProcessProvision": "Service of process provision",
  "juryTrialWaiver": "Jury trial waiver provision",
  "noticeMechanics": "Notice mechanics (e.g., how notices must be delivered, to what addresses)",
  "entireAgreementClause": "Entire agreement / integration clause"
}

### Type: "unit-purchase-agreement" — Unit Purchase Agreement
{
  "buyer": "Name of the buyer/purchaser entity",
  "seller": "Name of the seller entity",
  "entityName": "Name of the company/entity whose units are being purchased",
  "unitsPurchased": "Number or description of units being purchased",
  "pricePerUnit": "Price per unit with currency",
  "totalPurchasePrice": "Total purchase price / consideration with currency",
  "closingDate": "Closing date of the transaction",
  "representationsSummary": "Brief summary of key representations and warranties",
  "conditionsPrecedent": "Summary of conditions that must be met before closing",
  "indemnificationSummary": "Summary of indemnification provisions",
  "governingLaw": "Governing law jurisdiction",
  "effectiveDate": "Effective date of the agreement"
}

### Type: "schedule-k1" — IRS Schedule K-1 (Form 1065)

IMPORTANT: This is an IRS tax form. Extract every field precisely as printed.
- Checkboxes: return "Yes" if checked, "No" if unchecked
- Dollar amounts: include $ and commas (e.g., "$1,234,567")
- Percentages: include % sign (e.g., "50.00%")
- Losses/negatives: preserve parentheses or minus sign as shown
- Boxes 11, 13, 14, 15, 17, 18, 19, 20 may have coded sub-items — list ALL with their codes (e.g., "Code A: $1,000; Code Z: $500")
- If a box is empty or not applicable, return "N/A"

{
  "taxYear": "Tax year at top of form",
  "isFinalK1": "Final K-1 checkbox",
  "isAmendedK1": "Amended K-1 checkbox",
  "partnershipEin": "Part I, Line A: Partnership employer identification number (EIN). Extract exactly as printed, even if formatting differs from XX-XXXXXXX.",
  "partnershipNameAddress": "Part I, Line B: Partnership name and full address",
  "irsCenter": "Part I, Line C: IRS center where filed",
  "isPubliclyTradedPartnership": "Part I, Line D: PTP checkbox",
  "partnerTin": "Part II, Line E: Partner SSN or TIN",
  "partnerNameAddress": "Part II, Line F: Partner name and full address",
  "partnerType": "Line G: General partner or LLC member-manager / Limited partner or other LLC member",
  "isDomesticPartner": "Line H1: Domestic partner or Foreign partner",
  "disregardedEntityTin": "Line H2: Disregarded entity TIN or N/A",
  "disregardedEntityName": "Line H2: Disregarded entity name or N/A",
  "entityType": "Line I1: Entity type (Individual, Corporation, etc.)",
  "isRetirementPlan": "Line I2: Retirement plan checkbox",
  "profitBeginning": "Line J: Profit share Beginning %",
  "profitEnding": "Line J: Profit share Ending %",
  "lossBeginning": "Line J: Loss share Beginning %",
  "lossEnding": "Line J: Loss share Ending %",
  "capitalShareBeginning": "Line J: Capital share Beginning %",
  "capitalShareEnding": "Line J: Capital share Ending %",
  "decreaseDueToSaleOrExchange": "Line J: Sale/exchange decrease checkbox",
  "nonrecourseBeginning": "Line K1: Nonrecourse Beginning $",
  "nonrecourseEnding": "Line K1: Nonrecourse Ending $",
  "qualifiedNonrecourseBeginning": "Line K1: Qualified nonrecourse financing Beginning $",
  "qualifiedNonrecourseEnding": "Line K1: Qualified nonrecourse financing Ending $",
  "recourseBeginning": "Line K1: Recourse Beginning $",
  "recourseEnding": "Line K1: Recourse Ending $",
  "hasLowerTierLiabilities": "Line K2: Lower-tier partnerships checkbox",
  "hasGuaranteesOrObligations": "Line K3: Guarantees/obligations checkbox",
  "beginningCapitalAccount": "Line L: Beginning capital account $",
  "capitalContributed": "Line L: Capital contributed during year $",
  "currentYearNetIncome": "Line L: Current year net income (loss) $",
  "otherIncreaseDecrease": "Line L: Other increase (decrease) $",
  "withdrawalsAndDistributions": "Line L: Withdrawals & distributions $",
  "endingCapitalAccount": "Line L: Ending capital account $",
  "hasBuiltInGainLoss": "Line M: Built-in gain or loss",
  "section704cBeginning": "Line N: Section 704(c) Beginning $ or N/A",
  "section704cEnding": "Line N: Section 704(c) Ending $ or N/A",
  "box1OrdinaryBusinessIncome": "Box 1: Ordinary business income (loss) $",
  "box2NetRentalRealEstate": "Box 2: Net rental real estate income (loss) $",
  "box3OtherNetRentalIncome": "Box 3: Other net rental income (loss) $",
  "box4aGuaranteedPaymentsServices": "Box 4a: Guaranteed payments for services $",
  "box4bGuaranteedPaymentsCapital": "Box 4b: Guaranteed payments for capital $",
  "box4cTotalGuaranteedPayments": "Box 4c: Total guaranteed payments $",
  "box5InterestIncome": "Box 5: Interest income $",
  "box6aOrdinaryDividends": "Box 6a: Ordinary dividends $",
  "box6bQualifiedDividends": "Box 6b: Qualified dividends $",
  "box6cDividendEquivalents": "Box 6c: Dividend equivalents $",
  "box7Royalties": "Box 7: Royalties $",
  "box8NetShortTermCapitalGain": "Box 8: Net short-term capital gain (loss) $",
  "box9aNetLongTermCapitalGain": "Box 9a: Net long-term capital gain (loss) $",
  "box9bCollectiblesGain": "Box 9b: Collectibles (28%) gain (loss) $",
  "box9cUnrecapturedSection1250Gain": "Box 9c: Unrecaptured section 1250 gain $",
  "box10NetSection1231Gain": "Box 10: Net section 1231 gain (loss) $",
  "box11OtherIncome": "Box 11: Other income — list all coded sub-items",
  "box12Section179Deduction": "Box 12: Section 179 deduction $",
  "box13OtherDeductions": "Box 13: Other deductions — list all coded sub-items",
  "box14SelfEmploymentEarnings": "Box 14: Self-employment earnings — list all coded sub-items",
  "box15Credits": "Box 15: Credits — list all coded sub-items",
  "box16ScheduleK3Attached": "Box 16: Schedule K-3 attached checkbox",
  "box17AmtItems": "Box 17: AMT items — list all coded sub-items or N/A",
  "box18TaxExemptIncome": "Box 18: Tax-exempt income — list all coded sub-items or N/A",
  "box19Distributions": "Box 19: Distributions — list all coded sub-items or N/A",
  "box20OtherInformation": "Box 20: Other information — list all coded sub-items or N/A",
  "box21ForeignTaxesPaid": "Box 21: Foreign taxes paid or accrued $ or N/A",
  "box22MultipleAtRiskActivities": "Box 22: At-risk activities checkbox",
  "box23MultiplePassiveActivities": "Box 23: Passive activities checkbox"
}

## Response Format

Return exactly TWO fenced JSON blocks:

\`\`\`json-data
{
  "documentType": "<one of: lpa, agreement, bank-statement, valuation, loan-statement, promissory-note, unit-purchase-agreement, schedule-k1, expense-report>",
  "data": {
    // fields matching the identified document type above
  }
}
\`\`\`

\`\`\`json-citations
{
  "_citations": {
    "fieldKey": { "sourceText": "verbatim snippet from document containing the value", "sourcePage": 1 }
    // one entry per non-N/A field — sourceText must be an exact substring of the document text
  },
  "_transactionCitations": [
    {
      "description": { "sourceText": "CHECK #1234 PAYROLL", "sourcePage": 2 },
      "amount": { "sourceText": "-$5,432.10", "sourcePage": 2 }
    }
    // one entry per transaction row (only for bank-statement and loan-statement)
  ]
}
\`\`\``;

export function getUnifiedPrompt() {
  return {
    system: SYSTEM_PROMPT,
    user: UNIFIED_PROMPT,
  };
}

// --- Citation-only prompt (Stage 2): Given extracted data, locate citations ---

const CITATION_SYSTEM_PROMPT = `You are a document citation specialist. You are given a document and its already-extracted data fields. Locate each extracted value in the document and provide precise citations. Respond directly with the JSON block — no preamble or commentary.

Rules:
- For EVERY field that is not "N/A", provide a citation with "sourceText" and "sourcePage"
- "sourceText" MUST be a verbatim snippet (20-80 chars) from the document containing the extracted value and its surrounding context. It must be an exact substring of the document's visible text.
- "sourcePage" is the 1-indexed page number (null if unknown or single-page)
- For N/A fields, omit the citation entry
- For transactions, include a "_transactionCitations" array parallel to "transactions", mapping each transaction field key to its citation object
- Return ONLY valid JSON wrapped in \`\`\`json-citations fences`;

// --- Classification-only prompt: lightweight document type detection ---

const CLASSIFICATION_SYSTEM_PROMPT = `You are a financial document classification specialist. Identify the document type and respond with ONLY a JSON object — no preamble, no commentary.`;

const CLASSIFICATION_PROMPT = `Classify this document into one of the following types. Respond with ONLY a JSON object.

Document types:
- "lpa" — Limited Partnership Agreement / Side Letter
- "agreement" — Investment / Loan / Bond Agreement
- "bank-statement" — Bank Statement
- "valuation" — Investment / Asset Valuation Statement
- "loan-statement" — Loan Statement
- "promissory-note" — Promissory Note
- "unit-purchase-agreement" — Unit Purchase Agreement
- "schedule-k1" — IRS Schedule K-1 (Form 1065)
- "expense-report" — Concur Expense Report (expense summary with receipts)

\`\`\`json
{ "documentType": "<type>" }
\`\`\``;

export function getClassificationPrompt() {
  return {
    system: CLASSIFICATION_SYSTEM_PROMPT,
    user: CLASSIFICATION_PROMPT,
  };
}

// --- Type-specific extraction prompts: only include fields for the identified type ---

const TYPE_FIELD_SCHEMAS: Record<string, string> = {
  'lpa': `### Type: "lpa" — Limited Partnership Agreement / Side Letter

IMPORTANT: This is a complex legal document with many defined terms organized into 14 sections.
- For statutory references, quote exact section numbers (e.g., "Section 3.2(a)")
- For formula-based fields, describe the formula or reference the agreement section
- For Y/N classification fields (lpIsErisa, etc.), return "Yes" or "No"
- The "limitedPartners" field is an ARRAY — extract one entry per LP from the schedule of partners
- If a provision is not present in the agreement, return "N/A"

{
  "fundName": "Name of the fund as stated in the agreement",
  "legalName": "Full legal name of the partnership entity",
  "entityType": "Legal entity type (e.g., Delaware limited partnership)",
  "agreementType": "Type of agreement (e.g., Amended and Restated LPA)",
  "executionDate": "Date the agreement was executed/signed",
  "formationDate": "Date the partnership was formed",
  "certificateFilingDate": "Date the certificate of limited partnership was filed",
  "jurisdictionOfFormation": "Jurisdiction where the partnership was formed",
  "securitiesActRef": "Reference to Securities Act of 1933 provisions cited",
  "advisersActRef": "Reference to Investment Advisers Act of 1940 provisions cited",
  "investment1940ActRef": "Reference to Investment Company Act of 1940 provisions cited",
  "erisaRef": "Reference to ERISA provisions cited",
  "communicationsActRef": "Reference to Communications Act provisions cited",
  "delawareActRef": "Reference to Delaware Act or equivalent state act cited",
  "gpName": "Name of the General Partner entity",
  "gpEntityType": "Entity type of the General Partner",
  "gpJurisdiction": "Jurisdiction of organization of the GP",
  "gpCapitalCommitmentPctReq": "GP capital commitment % requirement",
  "gpDeemedContributionPct": "GP deemed contribution % (e.g., 80% deemed / 20% cash)",
  "gpRemovalPriceFormula": "Formula for GP removal price",
  "gpClawbackTerms": "Summary of GP clawback obligations",
  "investmentManagerName": "Name of the Investment Manager entity",
  "investmentManagerEntityType": "Entity type of the Investment Manager",
  "advisoryAgreementRef": "Reference to the Advisory Agreement (e.g., Annex B)",
  "initialLimitedPartnerName": "Name of the Initial Limited Partner",
  "initialLpWithdrawalTerms": "Terms under which the Initial LP may withdraw",
  "limitedPartners": [{ "lpName": "", "lpAddress": "", "lpCapitalCommitment": "", "lpUnpaidCapitalCommitment": "", "lpPercentageInterest": "", "lpIsErisa": "Y/N", "lpIsTaxExempt": "Y/N", "lpIsNonUs": "Y/N", "lpUbtiBlockerElection": "Y/N", "lpEciBlockerElection": "Y/N", "lpIsGovernmentPlan": "Y/N", "lpIsBhcPartner": "Y/N", "lpIsAffiliatedInvestor": "Y/N" }],
  "aggregateCapitalCommitments": "Total aggregate capital commitments with currency",
  "commitmentPeriod": "Commitment period (e.g., Closing Date to Expiration Date)",
  "finalPermittedClosingDate": "Last date for additional closings",
  "fundTermStructure": "Fund term with extensions (e.g., 10 years + 3 one-year extensions)",
  "fullInvestmentThreshold": "Full investment threshold (e.g., ≥80% drawn or reserved)",
  "followOnInvestmentCap": "Follow-on investment cap post-expiration (e.g., 35%)",
  "aggregateCommitmentCap": "Aggregate commitment cap without LPAC approval",
  "contributionPortfolioInvestments": "Capital call provisions for portfolio investments",
  "contributionFollowOn": "Capital call provisions for follow-on investments",
  "contributionManagementFee": "Capital call provisions for management fee",
  "contributionOrgExpenses": "Capital call provisions for organizational expenses",
  "contributionPartnershipExpenses": "Capital call provisions for partnership expenses",
  "contributionGuarantees": "Capital call provisions for guarantee obligations",
  "contributionCreditFacility": "Capital call provisions for credit facility obligations",
  "paymentNoticeDays": "Minimum days notice for capital calls (e.g., 10 business days)",
  "referenceRateDefinition": "Definition of reference rate (e.g., Prime Rate, SOFR)",
  "additionalAmountFormula": "Additional amount formula (e.g., Reference Rate + 2%)",
  "proRataShareBasis": "Basis for pro rata share calculation",
  "prePaymentAccountProvisions": "Pre-payment account provisions",
  "tier1ReturnOfCapital": "Tier 1 — return of contributed capital",
  "tier1RealizedCapital": "Tier 1 — realized capital definition",
  "tier1WritedownShare": "Tier 1 — writedown share allocation",
  "tier1RealizedCosts": "Tier 1 — realized costs treatment",
  "tier2PreferredReturnRate": "Tier 2 — preferred return rate (e.g., 8% IRR compounded annually)",
  "tier3CatchUpSplit": "Tier 3 — catch-up split (e.g., 80% GP / 20% LP until GP = 20% of profits)",
  "tier4CarriedInterestSplit": "Tier 4 — carried interest split (e.g., 80% LP / 20% GP)",
  "carriedInterestDefinition": "Full definition of carried interest",
  "distributionTimingRule": "Distribution timing rule (e.g., 60-day rule)",
  "tempInvestmentProceedsTreatment": "Treatment of temporary investment proceeds",
  "bridgeFinancingTreatment": "Treatment of bridge financing in waterfall",
  "reinvestmentAllowanceCap": "Reinvestment allowance cap (e.g., 120%)",
  "managementFeeRate": "Management fee rate (per Advisory Agreement)",
  "managementFeePaymentDates": "Management fee payment dates (e.g., quarterly)",
  "orgExpensesDefinition": "Definition and cap on organizational expenses",
  "partnershipExpensesDefinition": "Definition of partnership expenses",
  "dealFeesOffsetTreatment": "Deal fees offset treatment",
  "placementFeesTreatment": "Placement fees treatment",
  "expenseAllocationMechanics": "Expense allocation mechanics",
  "creditFacilityCap": "Credit facility cap (e.g., lesser of 15% of commitments or Unpaid Capital)",
  "guaranteeConditions": "Conditions for partnership guarantees",
  "pledgeRights": "Rights and restrictions on pledging interests",
  "erisaCapitalCallAccommodation": "ERISA capital call accommodation provisions",
  "designatedPersons": "Names of designated key persons",
  "keyPersonEventTrigger": "Key person event trigger definition",
  "suspensionPeriod": "Suspension period duration (e.g., 90 days)",
  "followOnCapDuringSuspension": "Follow-on cap during suspension (e.g., 25%)",
  "commitmentPeriodTermination": "Commitment period termination mechanics",
  "finalClawbackAmount": "Final clawback amount definition",
  "interimClawbackAmount": "Interim clawback amount definition",
  "clawbackDeterminationDate": "Clawback determination date",
  "clawbackGuarantees": "Clawback guarantees (e.g., personal guarantees, escrow)",
  "afterTaxAmountDefinition": "After-tax amount definition for clawback",
  "givebackPortfolioRelated": "Giveback obligations — portfolio investment related",
  "givebackOther": "Giveback obligations — other (e.g., indemnification)",
  "defaultingLpDefinition": "Definition of defaulting limited partner",
  "defaultedAmount": "How defaulted amount is calculated",
  "defaultedCapitalCommitment": "Treatment of defaulted capital commitment",
  "assignmentRules": "Assignment and transfer rules for LP interests",
  "requiredWithdrawals": "Conditions for required LP withdrawals",
  "planAssetsCompliance": "Plan assets compliance provisions",
  "privateFoundationRules": "Private foundation rules and restrictions",
  "fiscalYear": "Fiscal year (e.g., calendar year)",
  "capitalAccountRules": "Capital account maintenance rules",
  "profitLossAllocation": "Profit and loss allocation methodology",
  "section704bCompliance": "Section 704(b) compliance status",
  "withholdingPaymentProvisions": "Withholding payment provisions",
  "partnershipRepresentative": "Partnership representative designation",
  "imputedUnderpaymentAmount": "Imputed underpayment amount provisions",
  "lpAdvisoryCommittee": "LP Advisory Committee composition and powers",
  "majorityInInterestDefinition": "Majority in Interest definition",
  "amendmentThresholds": "Amendment voting thresholds",
  "requiredInterestDefinition": "Required Interest definition",
  "votingBasis": "Voting basis (e.g., Capital Commitments)",
  "affiliatedInvestorVotingExclusions": "Affiliated investor voting exclusions",
  "investmentGuidelines": "Investment guidelines summary (from Annex A)",
  "eligibleInvestments": "Eligible investments definition",
  "coInvestmentPercentage": "Co-investment percentage (e.g., 0–5%)",
  "permanentInvestmentsDefinition": "Permanent investments definition",
  "bridgeFinancingDefinition": "Bridge financing definition",
  "mediaCompanyRestrictions": "Media company investment restrictions",
  "erisaCovenants": "ERISA covenants",
  "ubtiEciBlockerStructure": "UBTI/ECI blocker structure description",
  "governingLaw": "Governing law (e.g., Delaware)",
  "jurisdictionVenue": "Jurisdiction and venue for disputes",
  "confidentialityClause": "Confidentiality clause summary",
  "indemnificationTerms": "Indemnification terms summary",
  "limitationOfLiability": "Limitation of liability standard",
  "willfulBreachDefinition": "Willful breach definition"
}`,

  'agreement': `### Type: "agreement" — Investment / Loan / Bond Agreement
{
  "agreementType": "Type of agreement (Investment/Loan/Bond)",
  "issuer": "Name of the issuer or borrower entity",
  "investorOrLender": "Name of the investor or lender entity",
  "principalAmount": "Principal/face amount with currency",
  "interestRate": "Interest rate (fixed or floating description)",
  "maturityDate": "Maturity or expiration date",
  "paymentFrequency": "Payment frequency (e.g., Monthly, Quarterly, Semi-Annual)",
  "collateral": "Description of collateral or security, if any",
  "covenants": "Summary of key covenants or conditions",
  "governingLaw": "Governing law jurisdiction"
}`,

  'bank-statement': `### Type: "bank-statement" — Bank Statement
{
  "bankName": "Name of the bank",
  "accountNumber": "Account number (may be partially masked)",
  "accountHolder": "Name of the account holder",
  "statementPeriodStart": "Statement period start date",
  "statementPeriodEnd": "Statement period end date",
  "openingBalance": "Opening/beginning balance with currency",
  "closingBalance": "Closing/ending balance with currency",
  "totalDeposits": "Total deposits/credits for the period",
  "totalWithdrawals": "Total withdrawals/debits for the period",
  "transactions": [{ "date": "", "description": "", "amount": "", "type": "debit or credit", "balance": "" }]
}`,

  'valuation': `### Type: "valuation" — Investment / Asset Valuation Statement
{
  "assetOrFundName": "Name of the asset, fund, or investment",
  "valuationDate": "Date of the valuation",
  "nav": "Net Asset Value with currency",
  "unitsOrSharesHeld": "Number of units or shares held",
  "pricePerUnit": "Price per unit/share with currency",
  "unrealizedGainLoss": "Unrealized gain or loss with currency",
  "costBasis": "Original cost basis with currency",
  "irr": "Internal Rate of Return percentage",
  "moic": "Multiple on Invested Capital (e.g., 1.5x)",
  "currency": "Currency code (e.g., USD, EUR, GBP)"
}`,

  'loan-statement': `### Type: "loan-statement" — Loan Statement
{
  "loanNumber": "Loan number or account number",
  "statementClosingDate": "Statement closing or as-of date",
  "paymentDueDate": "Next payment due date",
  "amountDue": "Total amount due with currency",
  "borrower": "Name of the borrower entity",
  "previousBalance": "Previous/prior period balance with currency",
  "advances": "Total advances or debits for the period with currency",
  "payments": "Total payments or credits for the period with currency",
  "currentBalance": "Current outstanding balance with currency",
  "principalDue": "Principal portion of payment due with currency",
  "interestDue": "Interest portion of payment due with currency",
  "lateFees": "Late fees amount with currency",
  "pastDuePayments": "Past due payments amount with currency",
  "maturityDate": "Loan maturity date",
  "autoDebitAccountNumber": "Auto-debit account number if applicable",
  "transactions": [{ "date": "", "description": "", "amount": "", "type": "debit or credit", "balance": "" }]
}`,

  'promissory-note': `### Type: "promissory-note" — Promissory Note

IMPORTANT: This is a legal debt instrument. Extract fields organized by the 14 sections below.
- For entity names, extract the FULL legal name as stated (e.g., "Acme Holdings LLC, a Delaware limited liability company")
- For clause/provision fields, summarize the key terms in 1-3 sentences
- For boolean-like fields (e.g., voluntaryPrepaymentPermitted), return "Yes", "No", or the specific condition
- If a provision is not present in the document, return "N/A"
- "governingLaw" is the jurisdiction name (e.g., "New York"); "governingLawClause" is the full clause text

{
  "documentTitle": "Title of the promissory note as stated on the document",
  "documentType": "Type of note (e.g., Secured Promissory Note, Convertible Note, Subordinated Note)",
  "internalReferenceNumber": "Internal reference or document number if present",
  "effectiveDate": "Date the note was executed/issued",
  "governingLaw": "Governing law jurisdiction name (e.g., New York, Delaware)",
  "relatedAgreementsReferenced": "Other agreements referenced (e.g., Security Agreement, Loan Agreement, Purchase Agreement)",
  "borrowerLegalName": "Full legal name of the borrower/maker entity",
  "borrowerEntityType": "Entity type of borrower (e.g., Delaware LLC, Nevada corporation)",
  "borrowerJurisdictionOfFormation": "Jurisdiction where borrower was formed/incorporated",
  "borrowerAddress": "Borrower's address as stated in the note",
  "borrowerSignatoryName": "Name of the person signing on behalf of the borrower",
  "borrowerSignatoryTitle": "Title of the borrower's signatory (e.g., President, Managing Member)",
  "lenderLegalName": "Full legal name of the lender/payee entity",
  "lenderEntityType": "Entity type of lender (e.g., Delaware LLC, national banking association)",
  "lenderAddress": "Lender's address as stated in the note",
  "lenderSignatoryName": "Name of the person signing on behalf of the lender",
  "lenderSignatoryTitle": "Title of the lender's signatory",
  "additionalPartyNames": "Names of any additional parties (guarantors, agents, etc.)",
  "additionalPartyRole": "Role of additional party (e.g., Guarantor, Collateral Agent)",
  "additionalPartySignatoryName": "Name of additional party's signatory",
  "additionalPartySignatoryTitle": "Title of additional party's signatory",
  "additionalPartyAddress": "Address of additional party",
  "principalAmount": "Principal amount of the note with currency (e.g., $5,000,000)",
  "currency": "Currency of the note (e.g., USD, EUR, or 'lawful money of the United States')",
  "initialInterestRate": "Initial/stated interest rate (e.g., 8.0% per annum)",
  "defaultInterestRateFirstTier": "First-tier default interest rate (e.g., 12.0% per annum)",
  "defaultInterestRateSecondTier": "Second-tier default interest rate if applicable (e.g., 18.0% per annum)",
  "maxLegalInterestCapProvision": "Maximum legal interest cap provision (e.g., usury savings clause language)",
  "interestCalculationMethod": "Simple or compound interest, and compounding frequency if applicable",
  "dayCountConvention": "Day count convention (e.g., 360/365, Actual/360, 30/360)",
  "interestPaymentTiming": "When interest is payable (e.g., monthly, quarterly, at maturity, accrued)",
  "postMaturityInterestTreatment": "Treatment of interest after maturity (e.g., PIK, default rate applies, continues to accrue)",
  "maturityDate": "Maturity or due date of the note",
  "earlyMaturityTriggers": "Events that trigger early maturity (e.g., change of control, material adverse change)",
  "saleEventAccelerationClause": "Terms under which a sale event accelerates the note",
  "eventOfDefaultAccelerationClause": "Terms under which an event of default accelerates the note",
  "voluntaryPrepaymentPermitted": "Whether voluntary prepayment is permitted (Yes/No/Conditional)",
  "prepaymentNoticePeriod": "Required notice period for prepayment (e.g., 30 days written notice)",
  "prepaymentPremiumPenalty": "Prepayment premium or penalty terms, or 'None'",
  "permittedUseCategories": "Permitted uses of loan proceeds (e.g., working capital, acquisitions)",
  "prohibitedUseCategories": "Prohibited uses of loan proceeds",
  "acquisitionTargetsReferenced": "Specific acquisition targets or transactions referenced",
  "securedUnsecuredStatus": "Whether the note is secured or unsecured",
  "securityAgreementReference": "Reference to the security agreement, if any",
  "collateralReference": "Description of collateral or reference to collateral schedule",
  "obligationsSecuredDefinition": "Definition of obligations secured under the note",
  "failureToPayPrincipal": "Failure to pay principal event of default trigger and terms",
  "failureToPayInterest": "Failure to pay interest event of default trigger and terms",
  "curePeriod": "Cure period for defaults (e.g., 5 business days for payment, 30 days for covenants)",
  "voluntaryBankruptcyTrigger": "Voluntary bankruptcy event of default trigger",
  "involuntaryBankruptcyTrigger": "Involuntary bankruptcy event of default trigger",
  "bankruptcyCureDismissalPeriod": "Period for dismissal of involuntary bankruptcy (e.g., 60 days)",
  "crossDefaultTrigger": "Cross-default provisions referencing other agreements",
  "judgmentThresholdTrigger": "Judgment threshold triggering default (e.g., judgments exceeding $X)",
  "breachOfRepresentationsTrigger": "Breach of representations event of default trigger",
  "breachOfCovenantsTrigger": "Breach of covenants event of default trigger",
  "automaticAccelerationProvisions": "Events triggering automatic acceleration (e.g., bankruptcy)",
  "discretionaryAccelerationProvisions": "Events permitting discretionary acceleration by lender",
  "collectionCostRecoveryProvision": "Provision for recovery of collection costs and attorneys' fees",
  "corporateAuthorityRepresentation": "Representation that borrower has corporate authority to execute",
  "authorizationOfIssuanceRepresentation": "Representation that issuance of note is duly authorized",
  "bindingObligationRepresentation": "Representation that note constitutes a binding obligation",
  "noOtherDebtInstrumentsRepresentation": "Representation regarding no other outstanding debt instruments",
  "useOfProceedsComplianceRepresentation": "Representation regarding compliance with use of proceeds restrictions",
  "solvencyRepresentation": "Representation regarding solvency of borrower",
  "noFraudulentTransferRepresentation": "Representation that transaction is not a fraudulent transfer",
  "indebtednessLimitation": "Limitation on additional indebtedness",
  "permittedIndebtednessExceptions": "Exceptions to indebtedness limitation (permitted indebtedness)",
  "lienRestriction": "Restriction on creation of liens",
  "permittedLiensDefinition": "Definition of permitted liens",
  "restrictedPaymentsProhibition": "Prohibition on restricted payments (dividends, distributions, etc.)",
  "assetDispositionRestriction": "Restriction on disposition of assets",
  "covenantDuration": "Duration of covenant obligations (e.g., until all obligations paid in full)",
  "borrowerAssignmentRestriction": "Restriction on borrower's ability to assign the note",
  "lenderAssignmentRights": "Lender's rights to assign or transfer the note",
  "successorsAndAssignsClause": "Successors and assigns binding clause",
  "taxClassificationTreatment": "Tax classification treatment of the note (e.g., treated as debt for tax purposes)",
  "reportingConsistencyObligation": "Obligation to report consistently with tax treatment",
  "waiverOfNoticeProvisions": "Waiver of notice provisions (e.g., presentment, demand, protest)",
  "amendmentRequirements": "Requirements for amending the note (e.g., written consent of both parties)",
  "waiverRequirements": "Requirements for waiving provisions of the note",
  "expenseReimbursementClause": "Expense reimbursement clause (e.g., borrower pays lender's legal fees)",
  "governingLawClause": "Full governing law clause text",
  "jurisdictionClause": "Jurisdiction clause for disputes",
  "venueClause": "Venue clause for disputes",
  "serviceOfProcessProvision": "Service of process provision",
  "juryTrialWaiver": "Jury trial waiver provision",
  "noticeMechanics": "Notice mechanics (e.g., how notices must be delivered, to what addresses)",
  "entireAgreementClause": "Entire agreement / integration clause"
}`,

  'unit-purchase-agreement': `### Type: "unit-purchase-agreement" — Unit Purchase Agreement
{
  "buyer": "Name of the buyer/purchaser entity",
  "seller": "Name of the seller entity",
  "entityName": "Name of the company/entity whose units are being purchased",
  "unitsPurchased": "Number or description of units being purchased",
  "pricePerUnit": "Price per unit with currency",
  "totalPurchasePrice": "Total purchase price / consideration with currency",
  "closingDate": "Closing date of the transaction",
  "representationsSummary": "Brief summary of key representations and warranties",
  "conditionsPrecedent": "Summary of conditions that must be met before closing",
  "indemnificationSummary": "Summary of indemnification provisions",
  "governingLaw": "Governing law jurisdiction",
  "effectiveDate": "Effective date of the agreement"
}`,

  'expense-report': `### Type: "expense-report" — Concur Expense Report with Receipts

IMPORTANT: This is a Concur expense report PDF that contains TWO sections:
1. REPORT SUMMARY (first pages): Contains the report header and a table of expense line items
2. RECEIPT IMAGES (remaining pages): Contains scanned/photographed receipts for the expenses

You MUST process the ENTIRE PDF as a single unit. Do NOT skip any pages.

Your tasks:
- Extract the report header fields (employee, report name, total, dates, approval status)
- Extract EVERY expense line item from the summary table
- Examine EVERY receipt image on subsequent pages and extract vendor, date, amount, description
- MATCH each receipt to its corresponding expense line item by vendor name, date, and amount
- Produce audit results: for each line item, indicate whether a matching receipt was found, whether amounts match, and flag any discrepancies

Matching rules:
- Match by vendor name first (fuzzy — "UBER" matches "Uber Technologies"), then by date and amount
- An amount matches if values are within $0.01 (accounting for tax/tip differences, flag as "amount-mismatch" if difference > $0.01)
- If no receipt is found for a line item, mark as "missing-receipt"
- If a receipt doesn't match any line item, it is an "unmatched-receipt"

{
  "employeeName": "Name of the employee who submitted the report",
  "reportName": "Name/title of the expense report",
  "reportId": "Report ID or reference number",
  "reportTotal": "Total amount of the expense report with currency",
  "submissionDate": "Date the report was submitted",
  "approvalStatus": "Approval status (e.g., Approved, Pending, Submitted)",
  "approverName": "Name of the approver/manager",
  "department": "Department or cost center",
  "expenseLineItems": [{ "date": "", "expenseType": "", "vendor": "", "description": "", "city": "", "amount": "", "paymentType": "" }],
  "receipts": [{ "vendor": "", "date": "", "amount": "", "description": "", "sourcePage": null }],
  "auditResults": [{ "lineItemIndex": 0, "receiptIndex": null, "status": "matched|amount-mismatch|missing-receipt", "reportedAmount": "", "receiptAmount": null, "amountDifference": null, "notes": "" }],
  "auditSummary": { "totalLineItems": 0, "matched": 0, "amountMismatches": 0, "missingReceipts": 0, "unmatchedReceipts": 0, "reportTotal": "", "receiptTotal": "", "isClean": true }
}`,

  'schedule-k1': `### Type: "schedule-k1" — IRS Schedule K-1 (Form 1065)

IMPORTANT: This is an IRS tax form. Extract every field precisely as printed.
- Checkboxes: return "Yes" if checked, "No" if unchecked
- Dollar amounts: include $ and commas (e.g., "$1,234,567")
- Percentages: include % sign (e.g., "50.00%")
- Losses/negatives: preserve parentheses or minus sign as shown
- Boxes 11, 13, 14, 15, 17, 18, 19, 20 may have coded sub-items — list ALL with their codes (e.g., "Code A: $1,000; Code Z: $500")
- If a box is empty or not applicable, return "N/A"

{
  "taxYear": "Tax year at top of form",
  "isFinalK1": "Final K-1 checkbox",
  "isAmendedK1": "Amended K-1 checkbox",
  "partnershipEin": "Part I, Line A: Partnership employer identification number (EIN). Extract exactly as printed, even if formatting differs from XX-XXXXXXX.",
  "partnershipNameAddress": "Part I, Line B: Partnership name and full address",
  "irsCenter": "Part I, Line C: IRS center where filed",
  "isPubliclyTradedPartnership": "Part I, Line D: PTP checkbox",
  "partnerTin": "Part II, Line E: Partner SSN or TIN",
  "partnerNameAddress": "Part II, Line F: Partner name and full address",
  "partnerType": "Line G: General partner or LLC member-manager / Limited partner or other LLC member",
  "isDomesticPartner": "Line H1: Domestic partner or Foreign partner",
  "disregardedEntityTin": "Line H2: Disregarded entity TIN or N/A",
  "disregardedEntityName": "Line H2: Disregarded entity name or N/A",
  "entityType": "Line I1: Entity type (Individual, Corporation, etc.)",
  "isRetirementPlan": "Line I2: Retirement plan checkbox",
  "profitBeginning": "Line J: Profit share Beginning %",
  "profitEnding": "Line J: Profit share Ending %",
  "lossBeginning": "Line J: Loss share Beginning %",
  "lossEnding": "Line J: Loss share Ending %",
  "capitalShareBeginning": "Line J: Capital share Beginning %",
  "capitalShareEnding": "Line J: Capital share Ending %",
  "decreaseDueToSaleOrExchange": "Line J: Sale/exchange decrease checkbox",
  "nonrecourseBeginning": "Line K1: Nonrecourse Beginning $",
  "nonrecourseEnding": "Line K1: Nonrecourse Ending $",
  "qualifiedNonrecourseBeginning": "Line K1: Qualified nonrecourse financing Beginning $",
  "qualifiedNonrecourseEnding": "Line K1: Qualified nonrecourse financing Ending $",
  "recourseBeginning": "Line K1: Recourse Beginning $",
  "recourseEnding": "Line K1: Recourse Ending $",
  "hasLowerTierLiabilities": "Line K2: Lower-tier partnerships checkbox",
  "hasGuaranteesOrObligations": "Line K3: Guarantees/obligations checkbox",
  "beginningCapitalAccount": "Line L: Beginning capital account $",
  "capitalContributed": "Line L: Capital contributed during year $",
  "currentYearNetIncome": "Line L: Current year net income (loss) $",
  "otherIncreaseDecrease": "Line L: Other increase (decrease) $",
  "withdrawalsAndDistributions": "Line L: Withdrawals & distributions $",
  "endingCapitalAccount": "Line L: Ending capital account $",
  "hasBuiltInGainLoss": "Line M: Built-in gain or loss",
  "section704cBeginning": "Line N: Section 704(c) Beginning $ or N/A",
  "section704cEnding": "Line N: Section 704(c) Ending $ or N/A",
  "box1OrdinaryBusinessIncome": "Box 1: Ordinary business income (loss) $",
  "box2NetRentalRealEstate": "Box 2: Net rental real estate income (loss) $",
  "box3OtherNetRentalIncome": "Box 3: Other net rental income (loss) $",
  "box4aGuaranteedPaymentsServices": "Box 4a: Guaranteed payments for services $",
  "box4bGuaranteedPaymentsCapital": "Box 4b: Guaranteed payments for capital $",
  "box4cTotalGuaranteedPayments": "Box 4c: Total guaranteed payments $",
  "box5InterestIncome": "Box 5: Interest income $",
  "box6aOrdinaryDividends": "Box 6a: Ordinary dividends $",
  "box6bQualifiedDividends": "Box 6b: Qualified dividends $",
  "box6cDividendEquivalents": "Box 6c: Dividend equivalents $",
  "box7Royalties": "Box 7: Royalties $",
  "box8NetShortTermCapitalGain": "Box 8: Net short-term capital gain (loss) $",
  "box9aNetLongTermCapitalGain": "Box 9a: Net long-term capital gain (loss) $",
  "box9bCollectiblesGain": "Box 9b: Collectibles (28%) gain (loss) $",
  "box9cUnrecapturedSection1250Gain": "Box 9c: Unrecaptured section 1250 gain $",
  "box10NetSection1231Gain": "Box 10: Net section 1231 gain (loss) $",
  "box11OtherIncome": "Box 11: Other income — list all coded sub-items",
  "box12Section179Deduction": "Box 12: Section 179 deduction $",
  "box13OtherDeductions": "Box 13: Other deductions — list all coded sub-items",
  "box14SelfEmploymentEarnings": "Box 14: Self-employment earnings — list all coded sub-items",
  "box15Credits": "Box 15: Credits — list all coded sub-items",
  "box16ScheduleK3Attached": "Box 16: Schedule K-3 attached checkbox",
  "box17AmtItems": "Box 17: AMT items — list all coded sub-items or N/A",
  "box18TaxExemptIncome": "Box 18: Tax-exempt income — list all coded sub-items or N/A",
  "box19Distributions": "Box 19: Distributions — list all coded sub-items or N/A",
  "box20OtherInformation": "Box 20: Other information — list all coded sub-items or N/A",
  "box21ForeignTaxesPaid": "Box 21: Foreign taxes paid or accrued $ or N/A",
  "box22MultipleAtRiskActivities": "Box 22: At-risk activities checkbox",
  "box23MultiplePassiveActivities": "Box 23: Passive activities checkbox"
}`,
};

const TYPED_EXTRACTION_SYSTEM_PROMPT = `You are a financial document data extraction specialist.

Your task: Extract all relevant fields from this document.

Rules:
- If a field cannot be determined from the document, use "N/A"
- For monetary amounts, include the currency symbol and number (e.g., "$1,000,000")
- For percentages, include the % sign (e.g., "2.0%")
- For dates, use the format shown in the document or ISO format (YYYY-MM-DD)

You MUST respond with exactly TWO fenced JSON blocks and nothing else — no preamble, no commentary.

Block 1 (\`\`\`json-data): Contains "documentType" and "data" with the extracted fields.
Block 2 (\`\`\`json-citations): Contains "_citations" and optionally "_transactionCitations".

Citation rules:
- For EVERY extracted field that is not "N/A", include a citation entry
- "sourceText" MUST be a verbatim snippet (20-80 chars) from the document containing the extracted value and its surrounding context. It must be an exact substring of the document's visible text.
- "sourcePage" is the 1-indexed page number (null if unknown or single-page)
- For N/A fields, omit the citation entry
- For transactions, include a "_transactionCitations" array parallel to "transactions", mapping each transaction field key to its citation object`;

export function getTypedExtractionPrompt(documentType: string) {
  const schema = TYPE_FIELD_SCHEMAS[documentType];
  if (!schema) {
    // Fallback to full unified prompt for unknown types
    return getUnifiedPrompt();
  }

  const hasTransactions = documentType === 'bank-statement' || documentType === 'loan-statement';
  const hasLimitedPartners = documentType === 'lpa';

  const user = `Extract all fields from this ${documentType} document.

## Fields to Extract

${schema}

## Response Format

Return exactly TWO fenced JSON blocks:

\`\`\`json-data
{
  "documentType": "${documentType}",
  "data": {
    // extracted fields
  }
}
\`\`\`

\`\`\`json-citations
{
  "_citations": {
    "fieldKey": { "sourceText": "verbatim snippet from document containing the value", "sourcePage": 1 }
  }${hasTransactions ? `,
  "_transactionCitations": [
    { "description": { "sourceText": "...", "sourcePage": 2 }, "amount": { "sourceText": "...", "sourcePage": 2 } }
  ]` : ''}${hasLimitedPartners ? `,
  "_limitedPartnerCitations": [
    { "lpName": { "sourceText": "...", "sourcePage": 1 }, "lpCapitalCommitment": { "sourceText": "...", "sourcePage": 1 } }
  ]` : ''}
}
\`\`\``;

  return {
    system: TYPED_EXTRACTION_SYSTEM_PROMPT,
    user,
  };
}

export function getCitationPrompt(
  documentType: string,
  data: Record<string, unknown>
): { system: string; user: string } {
  const fields: string[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (key === 'transactions' || key === 'limitedPartners') continue; // Handle separately
    if (value && value !== 'N/A') {
      fields.push(`  "${key}": ${JSON.stringify(value)}`);
    }
  }

  const transactions = data.transactions as Array<Record<string, unknown>> | undefined;
  let txSection = '';
  if (transactions && Array.isArray(transactions) && transactions.length > 0) {
    txSection = `\n\nExtracted transactions (${transactions.length} rows):\n${JSON.stringify(transactions, null, 2)}`;
  }

  const limitedPartners = data.limitedPartners as Array<Record<string, unknown>> | undefined;
  let lpSection = '';
  if (limitedPartners && Array.isArray(limitedPartners) && limitedPartners.length > 0) {
    lpSection = `\n\nExtracted limited partners (${limitedPartners.length} entries):\n${JSON.stringify(limitedPartners, null, 2)}`;
  }

  const user = `Given the document above, locate each extracted value and provide citations.

Document type: "${documentType}"

Extracted fields:
{
${fields.join(',\n')}
}${txSection}${lpSection}

Return JSON in this exact structure:
\`\`\`json-citations
{
  "_citations": {
    "fieldKey": { "sourceText": "verbatim snippet from document containing the value", "sourcePage": 1 }
  }${transactions && transactions.length > 0 ? `,
  "_transactionCitations": [
    {
      "description": { "sourceText": "...", "sourcePage": 2 },
      "amount": { "sourceText": "...", "sourcePage": 2 }
    }
  ]` : ''}${limitedPartners && limitedPartners.length > 0 ? `,
  "_limitedPartnerCitations": [
    {
      "lpName": { "sourceText": "...", "sourcePage": 1 },
      "lpCapitalCommitment": { "sourceText": "...", "sourcePage": 1 }
    }
  ]` : ''}
}
\`\`\``;

  return {
    system: CITATION_SYSTEM_PROMPT,
    user,
  };
}

// ─── Gap-Fill Prompt: LLM extracts only missing/low-confidence fields ───────

const GAP_FILL_SYSTEM_PROMPT = `You are a financial document data extraction specialist.

Some fields have already been extracted from this document by a prior process. Your task is to extract ONLY the remaining fields listed below. Do not re-extract fields that are already provided.

For each field you extract, include a citation snippet so we can verify the source.

Rules:
- If a field cannot be determined from the document, use "N/A"
- For monetary amounts, include the currency symbol and number (e.g., "$1,000,000")
- For percentages, include the % sign (e.g., "2.0%")
- For dates, use the format shown in the document or ISO format (YYYY-MM-DD)

Respond with ONLY a fenced JSON block — no preamble, no commentary.`;

/**
 * Build a gap-fill prompt that asks the LLM to extract only the fields
 * NOT already filled by deterministic extraction.
 */
export function getGapFillPrompt(
  documentType: string,
  preExtracted: Record<string, string>,
  allFieldKeys: string[],
  alternatives?: Record<string, Array<{ value: string; score: number }>>
): { system: string; user: string } {
  // Identify missing fields (not in preExtracted or set to N/A)
  const missingFields = allFieldKeys.filter(
    (key) => !(key in preExtracted) || preExtracted[key] === 'N/A' || preExtracted[key] === ''
  );

  if (missingFields.length === 0) {
    // All fields filled — return a minimal prompt
    return {
      system: GAP_FILL_SYSTEM_PROMPT,
      user: `All fields for this ${documentType} have been pre-extracted. No additional extraction needed.\n\n\`\`\`json\n{ "documentType": "${documentType}", "data": {} }\n\`\`\``,
    };
  }

  const schema = TYPE_FIELD_SCHEMAS[documentType];
  const fieldDescLines: string[] = [];

  if (schema) {
    // Parse field descriptions from schema to only include missing ones
    const fieldDescRegex = /"(\w+)":\s*"([^"]+)"/g;
    let match;
    while ((match = fieldDescRegex.exec(schema)) !== null) {
      if (missingFields.includes(match[1])) {
        fieldDescLines.push(`  "${match[1]}": "${match[2]}"`);
      }
    }
  }

  // If we couldn't parse from schema, just list the field keys
  if (fieldDescLines.length === 0) {
    for (const key of missingFields) {
      fieldDescLines.push(`  "${key}": "Extract this field"`);
    }
  }

  const preExtractedSummary = Object.entries(preExtracted)
    .filter(([, v]) => v && v !== 'N/A')
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n');

  // Build alternatives hint for fields where regex found candidates
  let alternativesSection = '';
  if (alternatives) {
    const altLines: string[] = [];
    for (const key of missingFields) {
      const alts = alternatives[key];
      if (alts && alts.length > 0) {
        const top3 = alts.slice(0, 3).map(a => `"${a.value}" (score: ${a.score})`).join(', ');
        altLines.push(`  ${key}: ${top3}`);
      }
    }
    if (altLines.length > 0) {
      alternativesSection = `\n\n## Candidate Values (from pattern matching — select the best or extract a better value)\n${altLines.join('\n')}`;
    }
  }

  const user = `Extract ONLY the following ${missingFields.length} missing fields from this ${documentType} document.

## Already Extracted (do NOT re-extract these)
${preExtractedSummary || '  (none)'}

## Fields to Extract
{
${fieldDescLines.join(',\n')}
}${alternativesSection}

## Response Format

\`\`\`json
{
  "documentType": "${documentType}",
  "data": {
    // only the missing fields listed above
  },
  "_citations": {
    "fieldKey": { "sourceText": "verbatim snippet from document", "sourcePage": 1 }
  }
}
\`\`\``;

  return {
    system: GAP_FILL_SYSTEM_PROMPT,
    user,
  };
}

// ─── Expense Report Parallel Extraction Prompts ─────────────────────────

export function getExpenseHeaderPrompt(): { system: string; user: string } {
  const system = `You are an expense report data extraction specialist.
Extract the report header fields and the expense line items table from this Concur expense report summary.

Rules:
- Extract every field precisely as shown in the document
- For monetary amounts, include the currency symbol and number (e.g., "$1,234.56")
- The expenseLineItems array must contain EVERY row from the expense line items table
- If a field cannot be determined, use "N/A"

Respond with ONLY a fenced JSON block — no preamble, no commentary.`;

  const user = `Extract the report header and all expense line items from this expense report summary.

## Fields to Extract

{
  "employeeName": "Name of the employee who submitted the report",
  "reportName": "Name/title of the expense report",
  "reportId": "Report ID or reference number",
  "reportTotal": "Total amount of the expense report with currency symbol",
  "submissionDate": "Date the report was submitted",
  "approvalStatus": "Approval status (e.g., Approved, Pending, Submitted)",
  "approverName": "Name of the approver/manager",
  "department": "Department or cost center",
  "expenseLineItems": [
    {
      "date": "Expense date",
      "expenseType": "Category (e.g., Meals, Transportation, Hotel)",
      "vendor": "Vendor/merchant name",
      "description": "Description if available",
      "city": "City where expense occurred",
      "amount": "Amount with currency symbol",
      "paymentType": "Payment method (e.g., Company Card, Out of Pocket, Cash)"
    }
  ]
}

## Response Format

\`\`\`json
{
  "employeeName": "...",
  "reportName": "...",
  "reportId": "...",
  "reportTotal": "...",
  "submissionDate": "...",
  "approvalStatus": "...",
  "approverName": "...",
  "department": "...",
  "expenseLineItems": [...]
}
\`\`\``;

  return { system, user };
}

export function getExpenseReceiptBatchPrompt(pageOffset: number): { system: string; user: string } {
  const system = `You are a receipt image data extraction specialist.
Extract vendor, date, amount, and description from each receipt in these pages.

Rules:
- Extract one entry per distinct receipt you can identify
- For monetary amounts, include the currency symbol (e.g., "$45.67")
- "sourcePage" must be the GLOBAL page number in the original PDF. The first page in this batch is page ${pageOffset}.
- If a receipt field cannot be determined, use "N/A" for strings or null for sourcePage
- If a page does not contain a receipt (e.g., blank page, cover page, continuation of text), skip it
- Look for the TOTAL amount on the receipt, not individual line items

Respond with ONLY a fenced JSON block — no preamble, no commentary.`;

  const user = `Extract all receipts from these pages. The first page in this batch is global page ${pageOffset}.

## Response Format

\`\`\`json
{
  "receipts": [
    {
      "vendor": "Merchant/vendor name",
      "date": "Receipt date",
      "amount": "Total amount with currency symbol",
      "description": "Brief description of items/services",
      "sourcePage": ${pageOffset}
    }
  ]
}
\`\`\``;

  return { system, user };
}

export function getExpenseAuditPrompt(
  lineItemsJson: string,
  receiptsJson: string,
  lineItemCount: number,
  receiptCount: number
): { system: string; user: string } {
  const system = `You are an expense report auditor. Match receipts to expense line items.

Matching strategy:
1. For each line item, search ALL receipts for the best match
2. Vendor matching is FUZZY — normalize before comparing:
   - "TRAVEL AGENCY SERVICES" can match "Travel Agency Svc" or similar
   - "DELTA AIR LINES" matches "Delta Airlines" or "DELTA"
   - "CHIPOTLE 1126" matches "Chipotle Mexican Grill" or "CHIPOTLE"
   - Ignore store numbers, Inc/LLC/Corp suffixes, and capitalization
3. After vendor match, confirm by amount (within $0.01) and date (within 1 day)
4. If amounts differ by more than $0.01, status is "amount-mismatch"
5. If no receipt matches at all, status is "missing-receipt"
6. Each receipt can match at most one line item and vice versa

Respond with ONLY a fenced JSON block — no preamble, no commentary.`;

  const user = `Match these ${receiptCount} receipts to ${lineItemCount} expense line items.

## Expense Line Items (${lineItemCount})
${lineItemsJson}

## Extracted Receipts (${receiptCount})
${receiptsJson}

Produce one auditResults entry for EVERY line item (index 0 through ${lineItemCount - 1}).

\`\`\`json
{
  "auditResults": [
    {
      "lineItemIndex": 0,
      "receiptIndex": 5,
      "status": "matched",
      "reportedAmount": "$50.00",
      "receiptAmount": "$50.00",
      "amountDifference": null,
      "notes": "Vendor: ACME matched to Acme Corp, amounts equal"
    },
    {
      "lineItemIndex": 1,
      "receiptIndex": null,
      "status": "missing-receipt",
      "reportedAmount": "$30.00",
      "receiptAmount": null,
      "amountDifference": null,
      "notes": "No matching receipt found"
    }
  ],
  "auditSummary": {
    "totalLineItems": ${lineItemCount},
    "matched": 0,
    "amountMismatches": 0,
    "missingReceipts": 0,
    "unmatchedReceipts": 0,
    "reportTotal": "$0.00",
    "receiptTotal": "$0.00",
    "isClean": false
  }
}
\`\`\``;

  return { system, user };
}
