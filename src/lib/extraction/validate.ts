import { DocumentType } from '../types/documents';
import {
  parseCurrency,
  parsePercentage,
  parseDate,
  CURRENCY_FIELDS,
  PERCENTAGE_FIELDS,
  DATE_FIELDS,
  REQUIRED_FIELDS,
  EIN_PATTERN,
} from './patterns';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
  expected?: string;
  actual?: string;
}

export interface ValidationResult {
  valid: boolean;  // true if no errors (warnings are OK)
  issues: ValidationIssue[];
}

// ─── Main Validator ─────────────────────────────────────────────────────────

/**
 * Validate extracted data for a given document type.
 * Returns issues categorized as errors or warnings.
 * `valid` is true only when there are ZERO errors (warnings don't block).
 */
export function validateExtraction(
  data: Record<string, unknown>,
  documentType: DocumentType
): ValidationResult {
  const issues: ValidationIssue[] = [];

  // 1. Universal field-type checks
  runUniversalChecks(data, documentType, issues);

  // 2. Per-document-type checks
  switch (documentType) {
    case 'bank-statement':
      validateBankStatement(data, issues);
      break;
    case 'loan-statement':
      validateLoanStatement(data, issues);
      break;
    case 'schedule-k1':
      validateScheduleK1(data, issues);
      break;
    case 'lpa':
      validateLpa(data, issues);
      break;
    case 'valuation':
      validateValuation(data, issues);
      break;
    case 'agreement':
      validateAgreement(data, issues);
      break;
    case 'promissory-note':
      validatePromissoryNote(data, issues);
      break;
    case 'unit-purchase-agreement':
      validateUnitPurchaseAgreement(data, issues);
      break;
    case 'expense-report':
      validateExpenseReport(data, issues);
      break;
  }

  const valid = !issues.some(i => i.severity === 'error');
  return { valid, issues };
}

// ─── Universal Checks ───────────────────────────────────────────────────────

function runUniversalChecks(
  data: Record<string, unknown>,
  documentType: DocumentType,
  issues: ValidationIssue[]
) {
  const currencyFields = CURRENCY_FIELDS[documentType];
  const percentageFields = PERCENTAGE_FIELDS[documentType];
  const dateFields = DATE_FIELDS[documentType];
  const requiredFields = REQUIRED_FIELDS[documentType];

  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string') continue;
    const v = value as string;
    if (v === 'N/A' || v === 'n/a' || v === '') {
      // Check if required
      if (requiredFields?.has(key)) {
        issues.push({
          field: key,
          severity: 'error',
          message: `Required field "${key}" is missing or N/A`,
          actual: v,
        });
      }
      continue;
    }

    // Currency parse check
    if (currencyFields?.has(key)) {
      if (parseCurrency(v) === null) {
        issues.push({
          field: key,
          severity: 'error',
          message: `Currency field "${key}" could not be parsed`,
          actual: v,
        });
      }
    }

    // Percentage parse check
    if (percentageFields?.has(key)) {
      if (parsePercentage(v) === null) {
        issues.push({
          field: key,
          severity: 'error',
          message: `Percentage field "${key}" could not be parsed`,
          actual: v,
        });
      }
    }

    // Date parse check
    if (dateFields?.has(key)) {
      if (parseDate(v) === null) {
        issues.push({
          field: key,
          severity: 'warning',
          message: `Date field "${key}" could not be parsed`,
          actual: v,
        });
      }
    }
  }
}

// ─── Bank Statement Validation ──────────────────────────────────────────────

function validateBankStatement(data: Record<string, unknown>, issues: ValidationIssue[]) {
  const opening = parseCurrency(data.openingBalance as string);
  const closing = parseCurrency(data.closingBalance as string);
  const deposits = parseCurrency(data.totalDeposits as string);
  const withdrawals = parseCurrency(data.totalWithdrawals as string);

  // Reconciliation check (WARNING — not error, because statements may include
  // interest, fees, reversals, adjustments not captured in totals)
  if (opening !== null && closing !== null && deposits !== null && withdrawals !== null) {
    const expected = opening + deposits - withdrawals;
    const diff = Math.abs(expected - closing);
    if (diff > 0.01) {
      issues.push({
        field: 'closingBalance',
        severity: 'warning',
        message: `Reconciliation: opening ($${opening.toFixed(2)}) + deposits ($${deposits.toFixed(2)}) - withdrawals ($${withdrawals.toFixed(2)}) = $${expected.toFixed(2)}, but closing is $${closing.toFixed(2)} (diff: $${diff.toFixed(2)})`,
        expected: `$${expected.toFixed(2)}`,
        actual: `$${closing.toFixed(2)}`,
      });
    }
  }

  // Date ordering check (WARNING)
  const startDate = parseDate(data.statementPeriodStart as string);
  const endDate = parseDate(data.statementPeriodEnd as string);
  if (startDate && endDate && startDate > endDate) {
    issues.push({
      field: 'statementPeriodEnd',
      severity: 'warning',
      message: `Statement period start is after end date`,
      expected: `start < end`,
      actual: `${data.statementPeriodStart} > ${data.statementPeriodEnd}`,
    });
  }

  // Transaction validation (WARNING)
  const transactions = data.transactions;
  if (Array.isArray(transactions)) {
    for (let i = 0; i < transactions.length; i++) {
      const tx = transactions[i] as Record<string, unknown>;
      if (tx.amount && typeof tx.amount === 'string') {
        if (parseCurrency(tx.amount) === null) {
          issues.push({
            field: `transactions[${i}].amount`,
            severity: 'warning',
            message: `Transaction ${i + 1} amount could not be parsed`,
            actual: tx.amount as string,
          });
        }
      }
      if (tx.date && typeof tx.date === 'string' && startDate && endDate) {
        const txDate = parseDate(tx.date);
        if (txDate && (txDate < startDate || txDate > endDate)) {
          issues.push({
            field: `transactions[${i}].date`,
            severity: 'warning',
            message: `Transaction ${i + 1} date is outside statement period`,
            actual: tx.date as string,
          });
        }
      }
    }
  }
}

// ─── Loan Statement Validation ──────────────────────────────────────────────

function validateLoanStatement(data: Record<string, unknown>, issues: ValidationIssue[]) {
  const amountDue = parseCurrency(data.amountDue as string);
  const principalDue = parseCurrency(data.principalDue as string);
  const interestDue = parseCurrency(data.interestDue as string);
  const lateFees = parseCurrency(data.lateFees as string);

  // Payment composition check (WARNING — some statements have extra fee categories)
  if (amountDue !== null && principalDue !== null && interestDue !== null) {
    const expectedMin = principalDue + interestDue + (lateFees ?? 0);
    const diff = Math.abs(amountDue - expectedMin);
    if (diff > 0.01) {
      issues.push({
        field: 'amountDue',
        severity: 'warning',
        message: `Amount due ($${amountDue.toFixed(2)}) doesn't equal principal ($${principalDue.toFixed(2)}) + interest ($${interestDue.toFixed(2)})${lateFees !== null ? ` + late fees ($${lateFees.toFixed(2)})` : ''} = $${expectedMin.toFixed(2)}`,
        expected: `$${expectedMin.toFixed(2)}`,
        actual: `$${amountDue.toFixed(2)}`,
      });
    }
  }

  // Date checks
  const dueDate = parseDate(data.paymentDueDate as string);
  const maturity = parseDate(data.maturityDate as string);
  if (dueDate && maturity && dueDate > maturity) {
    issues.push({
      field: 'paymentDueDate',
      severity: 'warning',
      message: 'Payment due date is after maturity date',
      actual: `${data.paymentDueDate} > ${data.maturityDate}`,
    });
  }

  // Balance plausibility (WARNING)
  const current = parseCurrency(data.currentBalance as string);
  const previous = parseCurrency(data.previousBalance as string);
  if (current !== null && previous !== null && previous > 0) {
    const changeRatio = Math.abs(current - previous) / previous;
    if (changeRatio > 0.5) {
      issues.push({
        field: 'currentBalance',
        severity: 'warning',
        message: `Balance changed by ${(changeRatio * 100).toFixed(0)}% from previous ($${previous.toFixed(2)}) to current ($${current.toFixed(2)})`,
        actual: `${(changeRatio * 100).toFixed(0)}% change`,
      });
    }
  }
}

// ─── Schedule K-1 Validation ────────────────────────────────────────────────

function validateScheduleK1(data: Record<string, unknown>, issues: ValidationIssue[]) {
  // Tax year format check — must be a 4-digit year
  const taxYear = data.taxYear as string | undefined;
  if (taxYear && taxYear !== 'N/A' && taxYear !== 'n/a' && taxYear !== '') {
    if (!/^\d{4}$/.test(taxYear.trim())) {
      issues.push({
        field: 'taxYear',
        severity: 'warning',
        message: `Tax year "${taxYear}" doesn't look like a 4-digit year`,
        actual: taxYear,
      });
    }
  }

  // EIN format check (ERROR)
  const ein = data.partnershipEin as string | undefined;
  if (ein && ein !== 'N/A' && !EIN_PATTERN.test(ein)) {
    issues.push({
      field: 'partnershipEin',
      severity: 'error',
      message: `Partnership EIN doesn't match expected format (XX-XXXXXXX)`,
      actual: ein,
    });
  }

  // Box 4c = 4a + 4b (WARNING)
  const box4a = parseCurrency(data.box4aGuaranteedPaymentsServices as string);
  const box4b = parseCurrency(data.box4bGuaranteedPaymentsCapital as string);
  const box4c = parseCurrency(data.box4cTotalGuaranteedPayments as string);
  if (box4a !== null && box4b !== null && box4c !== null) {
    const expected4c = box4a + box4b;
    if (Math.abs(expected4c - box4c) > 0.01) {
      issues.push({
        field: 'box4cTotalGuaranteedPayments',
        severity: 'warning',
        message: `Box 4c ($${box4c.toFixed(2)}) doesn't equal Box 4a ($${box4a.toFixed(2)}) + Box 4b ($${box4b.toFixed(2)}) = $${expected4c.toFixed(2)}`,
        expected: `$${expected4c.toFixed(2)}`,
        actual: `$${box4c.toFixed(2)}`,
      });
    }
  }

  // Capital account reconciliation (WARNING)
  const beginning = parseCurrency(data.beginningCapitalAccount as string);
  const contributed = parseCurrency(data.capitalContributed as string);
  const netIncome = parseCurrency(data.currentYearNetIncome as string);
  const other = parseCurrency(data.otherIncreaseDecrease as string);
  const withdrawals = parseCurrency(data.withdrawalsAndDistributions as string);
  const ending = parseCurrency(data.endingCapitalAccount as string);

  if (beginning !== null && ending !== null) {
    const parts = [contributed, netIncome, other].filter(v => v !== null) as number[];
    const wdl = withdrawals ?? 0;
    if (parts.length > 0) {
      const expected = beginning + parts.reduce((a, b) => a + b, 0) - wdl;
      const diff = Math.abs(expected - ending);
      if (diff > 0.01) {
        issues.push({
          field: 'endingCapitalAccount',
          severity: 'warning',
          message: `Capital account: beginning ($${beginning.toFixed(2)}) + contributions/income - withdrawals ($${wdl.toFixed(2)}) = $${expected.toFixed(2)}, but ending is $${ending.toFixed(2)}`,
          expected: `$${expected.toFixed(2)}`,
          actual: `$${ending.toFixed(2)}`,
        });
      }
    }
  }
}

// ─── LPA Validation ────────────────────────────────────────────────────────

function validateLpa(data: Record<string, unknown>, issues: ValidationIssue[]) {
  // LP commitments sum vs aggregate (WARNING)
  const aggregate = parseCurrency(data.aggregateCapitalCommitments as string);
  const lps = data.limitedPartners as Array<Record<string, unknown>> | undefined;
  if (aggregate !== null && Array.isArray(lps) && lps.length > 0) {
    let lpSum = 0;
    let parseable = 0;
    for (const lp of lps) {
      const commit = parseCurrency(lp.lpCapitalCommitment as string);
      if (commit !== null) { lpSum += commit; parseable++; }
    }
    if (parseable > 0) {
      const diff = Math.abs(aggregate - lpSum);
      if (diff > 1) {
        issues.push({
          field: 'aggregateCapitalCommitments',
          severity: 'warning',
          message: `Sum of ${parseable} LP commitments ($${lpSum.toFixed(2)}) doesn't match aggregate ($${aggregate.toFixed(2)})`,
          expected: `$${aggregate.toFixed(2)}`,
          actual: `$${lpSum.toFixed(2)}`,
        });
      }
    }
  }

  // Management fee rate should be a valid percentage (WARNING)
  const mgmtFee = data.managementFeeRate as string | undefined;
  if (mgmtFee && mgmtFee !== 'N/A' && parsePercentage(mgmtFee) === null) {
    issues.push({
      field: 'managementFeeRate',
      severity: 'warning',
      message: `Management fee rate "${mgmtFee}" could not be parsed as a percentage`,
      actual: mgmtFee,
    });
  }

  // Preferred return rate should be a valid percentage (WARNING)
  const prefReturn = data.tier2PreferredReturnRate as string | undefined;
  if (prefReturn && prefReturn !== 'N/A' && parsePercentage(prefReturn) === null) {
    issues.push({
      field: 'tier2PreferredReturnRate',
      severity: 'warning',
      message: `Preferred return rate "${prefReturn}" could not be parsed as a percentage`,
      actual: prefReturn,
    });
  }
}

// ─── Valuation Validation ──────────────────────────────────────────────────

function validateValuation(data: Record<string, unknown>, issues: ValidationIssue[]) {
  // NAV should be non-negative (WARNING)
  const nav = parseCurrency(data.nav as string);
  if (nav !== null && nav < 0) {
    issues.push({
      field: 'nav',
      severity: 'warning',
      message: `NAV is negative ($${nav.toFixed(2)})`,
      actual: `$${nav.toFixed(2)}`,
    });
  }

  // Cost basis should be non-negative (WARNING)
  const costBasis = parseCurrency(data.costBasis as string);
  if (costBasis !== null && costBasis < 0) {
    issues.push({
      field: 'costBasis',
      severity: 'warning',
      message: `Cost basis is negative ($${costBasis.toFixed(2)})`,
      actual: `$${costBasis.toFixed(2)}`,
    });
  }

  // IRR should be a valid percentage (WARNING)
  const irr = data.irr as string | undefined;
  if (irr && irr !== 'N/A' && parsePercentage(irr) === null) {
    issues.push({
      field: 'irr',
      severity: 'warning',
      message: `IRR "${irr}" could not be parsed as a percentage`,
      actual: irr,
    });
  }
}

// ─── Agreement Validation ──────────────────────────────────────────────────

function validateAgreement(data: Record<string, unknown>, issues: ValidationIssue[]) {
  // Maturity date should be after execution date (WARNING)
  const execution = parseDate(data.executionDate as string);
  const maturity = parseDate(data.maturityDate as string);
  if (execution && maturity && execution > maturity) {
    issues.push({
      field: 'maturityDate',
      severity: 'warning',
      message: 'Maturity date is before execution date',
      actual: `${data.executionDate} > ${data.maturityDate}`,
    });
  }

  // Principal amount should be positive (WARNING)
  const principal = parseCurrency(data.principalAmount as string);
  if (principal !== null && principal <= 0) {
    issues.push({
      field: 'principalAmount',
      severity: 'warning',
      message: `Principal amount is non-positive ($${principal.toFixed(2)})`,
      actual: `$${principal.toFixed(2)}`,
    });
  }
}

// ─── Promissory Note Validation ─────────────────────────────────────────────

function validatePromissoryNote(data: Record<string, unknown>, issues: ValidationIssue[]) {
  // Maturity date should be after effective date (WARNING)
  const effective = parseDate(data.effectiveDate as string);
  const maturity = parseDate(data.maturityDate as string);
  if (effective && maturity && effective > maturity) {
    issues.push({
      field: 'maturityDate',
      severity: 'warning',
      message: 'Maturity date is before effective date',
      actual: `${data.effectiveDate} > ${data.maturityDate}`,
    });
  }

  // Principal amount should be positive (WARNING)
  const principal = parseCurrency(data.principalAmount as string);
  if (principal !== null && principal <= 0) {
    issues.push({
      field: 'principalAmount',
      severity: 'warning',
      message: `Principal amount is non-positive ($${principal.toFixed(2)})`,
      actual: `$${principal.toFixed(2)}`,
    });
  }

  // Default interest rate should be >= initial interest rate (WARNING)
  const initialRate = parsePercentage(data.initialInterestRate as string);
  const defaultRate1 = parsePercentage(data.defaultInterestRateFirstTier as string);
  if (initialRate !== null && defaultRate1 !== null && defaultRate1 < initialRate) {
    issues.push({
      field: 'defaultInterestRateFirstTier',
      severity: 'warning',
      message: `Default rate (${defaultRate1}%) is less than initial rate (${initialRate}%)`,
      actual: `${defaultRate1}%`,
      expected: `>= ${initialRate}%`,
    });
  }

  // Second-tier default rate should be >= first-tier (WARNING)
  const defaultRate2 = parsePercentage(data.defaultInterestRateSecondTier as string);
  if (defaultRate1 !== null && defaultRate2 !== null && defaultRate2 < defaultRate1) {
    issues.push({
      field: 'defaultInterestRateSecondTier',
      severity: 'warning',
      message: `Second-tier default rate (${defaultRate2}%) is less than first-tier (${defaultRate1}%)`,
      actual: `${defaultRate2}%`,
      expected: `>= ${defaultRate1}%`,
    });
  }

  // Borrower and lender should be different entities (WARNING)
  const borrower = data.borrowerLegalName as string | undefined;
  const lender = data.lenderLegalName as string | undefined;
  if (borrower && lender && borrower !== 'N/A' && lender !== 'N/A' &&
      borrower.toLowerCase().trim() === lender.toLowerCase().trim()) {
    issues.push({
      field: 'lenderLegalName',
      severity: 'warning',
      message: 'Borrower and lender appear to be the same entity',
      actual: `Both: ${borrower}`,
    });
  }
}

// ─── Expense Report Validation ──────────────────────────────────────────

function validateExpenseReport(data: Record<string, unknown>, issues: ValidationIssue[]) {
  // Report total should match sum of line items (WARNING)
  const reportTotal = parseCurrency(data.reportTotal as string);
  const lineItems = data.expenseLineItems as Array<Record<string, unknown>> | undefined;
  if (reportTotal !== null && Array.isArray(lineItems) && lineItems.length > 0) {
    let lineItemSum = 0;
    let parseableCount = 0;
    for (const item of lineItems) {
      const amt = parseCurrency(item.amount as string);
      if (amt !== null) { lineItemSum += amt; parseableCount++; }
    }
    if (parseableCount > 0) {
      const diff = Math.abs(reportTotal - lineItemSum);
      if (diff > 0.01) {
        issues.push({
          field: 'reportTotal',
          severity: 'warning',
          message: `Report total ($${reportTotal.toFixed(2)}) doesn't match sum of ${parseableCount} line items ($${lineItemSum.toFixed(2)})`,
          expected: `$${lineItemSum.toFixed(2)}`,
          actual: `$${reportTotal.toFixed(2)}`,
        });
      }
    }
  }

  // Check line item amounts are parseable (WARNING)
  if (Array.isArray(lineItems)) {
    for (let i = 0; i < lineItems.length; i++) {
      const item = lineItems[i] as Record<string, unknown>;
      if (item.amount && typeof item.amount === 'string' && parseCurrency(item.amount) === null) {
        issues.push({
          field: `expenseLineItems[${i}].amount`,
          severity: 'warning',
          message: `Line item ${i + 1} amount could not be parsed`,
          actual: item.amount,
        });
      }
    }
  }

  // Check receipt amounts are parseable (WARNING)
  const receipts = data.receipts as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(receipts)) {
    for (let i = 0; i < receipts.length; i++) {
      const receipt = receipts[i] as Record<string, unknown>;
      if (receipt.amount && typeof receipt.amount === 'string' && parseCurrency(receipt.amount) === null) {
        issues.push({
          field: `receipts[${i}].amount`,
          severity: 'warning',
          message: `Receipt ${i + 1} amount could not be parsed`,
          actual: receipt.amount,
        });
      }
    }
  }

  // Audit summary consistency checks (WARNING)
  const auditSummary = data.auditSummary as Record<string, unknown> | undefined;
  if (auditSummary) {
    const totalItems = auditSummary.totalLineItems as number | undefined;
    const matched = auditSummary.matched as number | undefined;
    const mismatches = auditSummary.amountMismatches as number | undefined;
    const missing = auditSummary.missingReceipts as number | undefined;
    if (totalItems != null && matched != null && mismatches != null && missing != null) {
      const accounted = matched + mismatches + missing;
      if (accounted !== totalItems) {
        issues.push({
          field: 'auditSummary',
          severity: 'warning',
          message: `Audit summary: matched (${matched}) + mismatches (${mismatches}) + missing (${missing}) = ${accounted}, but total line items is ${totalItems}`,
          expected: String(totalItems),
          actual: String(accounted),
        });
      }
    }
  }
}

// ─── Unit Purchase Agreement Validation ─────────────────────────────────────

function validateUnitPurchaseAgreement(data: Record<string, unknown>, issues: ValidationIssue[]) {
  // Closing date should be after effective date (WARNING)
  const effective = parseDate(data.effectiveDate as string);
  const closing = parseDate(data.closingDate as string);
  if (effective && closing && effective > closing) {
    issues.push({
      field: 'closingDate',
      severity: 'warning',
      message: 'Closing date is before effective date',
      actual: `${data.effectiveDate} > ${data.closingDate}`,
    });
  }

  // Purchase price should be positive (WARNING)
  const price = parseCurrency(data.totalPurchasePrice as string);
  if (price !== null && price <= 0) {
    issues.push({
      field: 'totalPurchasePrice',
      severity: 'warning',
      message: `Purchase price is non-positive ($${price.toFixed(2)})`,
      actual: `$${price.toFixed(2)}`,
    });
  }
}
