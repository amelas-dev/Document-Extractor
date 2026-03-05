import Papa from 'papaparse';
import {
  DocumentType,
  ExtractionResult,
  BankStatementExtraction,
  LoanStatementExtraction,
  LpaExtraction,
  ExpenseReportExtraction,
  FIELD_LABELS,
  DOCUMENT_FIELDS,
} from './types/documents';

const TX_FIELD_LABELS: Record<string, string> = {
  date: 'Date',
  description: 'Description',
  amount: 'Amount',
  type: 'Type',
  balance: 'Balance',
};
const TX_FIELDS = ['date', 'description', 'amount', 'type', 'balance'];

const LP_FIELD_LABELS: Record<string, string> = {
  lpName: 'LP Name',
  lpAddress: 'Address',
  lpCapitalCommitment: 'Capital Commitment',
  lpUnpaidCapitalCommitment: 'Unpaid Commitment',
  lpPercentageInterest: '% Interest',
  lpIsErisa: 'ERISA',
  lpIsTaxExempt: 'Tax Exempt',
  lpIsNonUs: 'Non-US',
  lpUbtiBlockerElection: 'UBTI Blocker',
  lpEciBlockerElection: 'ECI Blocker',
  lpIsGovernmentPlan: 'Gov Plan',
  lpIsBhcPartner: 'BHC Partner',
  lpIsAffiliatedInvestor: 'Affiliated',
};
const LP_FIELDS = [
  'lpName', 'lpAddress', 'lpCapitalCommitment', 'lpUnpaidCapitalCommitment',
  'lpPercentageInterest', 'lpIsErisa', 'lpIsTaxExempt', 'lpIsNonUs',
  'lpUbtiBlockerElection', 'lpEciBlockerElection', 'lpIsGovernmentPlan',
  'lpIsBhcPartner', 'lpIsAffiliatedInvestor',
];

const EXPENSE_LINE_FIELDS = ['date', 'expenseType', 'vendor', 'description', 'city', 'amount', 'paymentType'];
const EXPENSE_LINE_LABELS: Record<string, string> = {
  date: 'Date',
  expenseType: 'Expense Type',
  vendor: 'Vendor',
  description: 'Description',
  city: 'City',
  amount: 'Amount',
  paymentType: 'Payment Type',
};

const AUDIT_FIELDS = ['reportedAmount', 'receiptAmount', 'status', 'amountDifference', 'notes'];
const AUDIT_LABELS: Record<string, string> = {
  reportedAmount: 'Reported Amount',
  receiptAmount: 'Receipt Amount',
  status: 'Audit Status',
  amountDifference: 'Difference',
  notes: 'Notes',
};

export function generateCsv(
  data: ExtractionResult,
  documentType: DocumentType,
  fieldLabels?: Record<string, string>,
  documentFields?: Record<string, string[]>
): string {
  const fields = documentFields?.[documentType] ?? DOCUMENT_FIELDS[documentType];

  // Build flat field rows
  const rows: { Field: string; Value: string }[] = fields.map((key) => ({
    Field: fieldLabels?.[key] ?? FIELD_LABELS[key] ?? key,
    Value: (data as unknown as Record<string, unknown>)[key] as string,
  }));

  // Append transactions as unified Field/Value rows
  if (documentType === 'bank-statement' || documentType === 'loan-statement') {
    const txData = documentType === 'loan-statement'
      ? (data as LoanStatementExtraction)
      : (data as BankStatementExtraction);
    if (txData.transactions && txData.transactions.length > 0) {
      for (let i = 0; i < txData.transactions.length; i++) {
        const tx = txData.transactions[i];
        for (const field of TX_FIELDS) {
          rows.push({
            Field: `Tx ${i + 1} - ${TX_FIELD_LABELS[field]}`,
            Value: (tx as unknown as Record<string, string>)[field] || '',
          });
        }
      }
    }
  }

  // Append limited partners as unified Field/Value rows
  if (documentType === 'lpa') {
    const lpaData = data as LpaExtraction;
    if (lpaData.limitedPartners && lpaData.limitedPartners.length > 0) {
      for (let i = 0; i < lpaData.limitedPartners.length; i++) {
        const lp = lpaData.limitedPartners[i];
        for (const field of LP_FIELDS) {
          rows.push({
            Field: `LP ${i + 1} - ${LP_FIELD_LABELS[field]}`,
            Value: (lp as unknown as Record<string, string>)[field] || '',
          });
        }
      }
    }
  }

  // Append expense line items + audit results
  if (documentType === 'expense-report') {
    const expData = data as ExpenseReportExtraction;
    if (expData.expenseLineItems?.length) {
      for (let i = 0; i < expData.expenseLineItems.length; i++) {
        const item = expData.expenseLineItems[i];
        for (const field of EXPENSE_LINE_FIELDS) {
          rows.push({
            Field: `Expense ${i + 1} - ${EXPENSE_LINE_LABELS[field]}`,
            Value: (item as unknown as Record<string, string>)[field] || '',
          });
        }
        // Append audit result for this line item
        const audit = expData.auditResults?.find((r) => r.lineItemIndex === i);
        if (audit) {
          for (const field of AUDIT_FIELDS) {
            rows.push({
              Field: `Expense ${i + 1} - Audit ${AUDIT_LABELS[field]}`,
              Value: String((audit as unknown as Record<string, unknown>)[field] ?? ''),
            });
          }
        }
      }
    }
  }

  return Papa.unparse(rows);
}

export interface GroupCsvItem {
  fileName: string;
  data: ExtractionResult;
  documentType: DocumentType;
}

export function generateGroupCsv(
  items: GroupCsvItem[],
  fieldLabels?: Record<string, string>,
  documentFields?: Record<string, string[]>
): string {
  const allRows: { Document: string; Field: string; Value: string }[] = [];

  for (const item of items) {
    const fields = documentFields?.[item.documentType] ?? DOCUMENT_FIELDS[item.documentType];
    const record = item.data as unknown as Record<string, unknown>;

    for (const key of fields) {
      allRows.push({
        Document: item.fileName,
        Field: fieldLabels?.[key] ?? FIELD_LABELS[key] ?? key,
        Value: String(record[key] ?? ''),
      });
    }

    if (item.documentType === 'bank-statement' || item.documentType === 'loan-statement') {
      const txData = item.data as BankStatementExtraction | LoanStatementExtraction;
      if (txData.transactions?.length) {
        for (let i = 0; i < txData.transactions.length; i++) {
          const tx = txData.transactions[i];
          for (const field of TX_FIELDS) {
            allRows.push({
              Document: item.fileName,
              Field: `Tx ${i + 1} - ${TX_FIELD_LABELS[field]}`,
              Value: (tx as unknown as Record<string, string>)[field] || '',
            });
          }
        }
      }
    }

    if (item.documentType === 'lpa') {
      const lpaData = item.data as LpaExtraction;
      if (lpaData.limitedPartners?.length) {
        for (let i = 0; i < lpaData.limitedPartners.length; i++) {
          const lp = lpaData.limitedPartners[i];
          for (const field of LP_FIELDS) {
            allRows.push({
              Document: item.fileName,
              Field: `LP ${i + 1} - ${LP_FIELD_LABELS[field]}`,
              Value: (lp as unknown as Record<string, string>)[field] || '',
            });
          }
        }
      }
    }

    if (item.documentType === 'expense-report') {
      const expData = item.data as ExpenseReportExtraction;
      if (expData.expenseLineItems?.length) {
        for (let i = 0; i < expData.expenseLineItems.length; i++) {
          const lineItem = expData.expenseLineItems[i];
          for (const field of EXPENSE_LINE_FIELDS) {
            allRows.push({
              Document: item.fileName,
              Field: `Expense ${i + 1} - ${EXPENSE_LINE_LABELS[field]}`,
              Value: (lineItem as unknown as Record<string, string>)[field] || '',
            });
          }
          const audit = expData.auditResults?.find((r) => r.lineItemIndex === i);
          if (audit) {
            for (const field of AUDIT_FIELDS) {
              allRows.push({
                Document: item.fileName,
                Field: `Expense ${i + 1} - Audit ${AUDIT_LABELS[field]}`,
                Value: String((audit as unknown as Record<string, unknown>)[field] ?? ''),
              });
            }
          }
        }
      }
    }
  }

  return Papa.unparse(allRows);
}

export function downloadCsv(csv: string, fileName: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
