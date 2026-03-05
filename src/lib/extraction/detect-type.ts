import { DocumentType } from '../types/documents';

/**
 * Detect document type from filename patterns.
 * Used by both client and server (must stay lightweight — no server-side imports).
 *
 * The extractor registry (src/lib/ai/extractors/registry.ts) has its own
 * extensible detection based on strategy signals for server-side use.
 * When adding a new document type, add the filename pattern here too.
 */
export function detectDocumentTypeHint(fileName: string): DocumentType | null {
  const lower = fileName.toLowerCase();
  // Expense reports: "concur" or "expense report" in name, or filename has dollar amount like "$6,092.32"
  if (/expense[\s_-]?report|concur/i.test(lower)) return 'expense-report';
  if (/\$[\d,]+\.\d{2}/.test(fileName) && !/k[\s_-]?1|schedule|statement|loan|valuation/i.test(lower)) return 'expense-report';
  if (/k[\s_-]?1|schedule[\s_-]?k/i.test(lower)) return 'schedule-k1';
  if (/bank[\s_-]?stat/i.test(lower)) return 'bank-statement';
  if (/loan[\s_-]?stat/i.test(lower)) return 'loan-statement';
  if (/valuation/i.test(lower)) return 'valuation';
  if (/promissory[\s_-]?note/i.test(lower)) return 'promissory-note';
  // Check LPA before unit-purchase-agreement: many LPAs include "Unit Purchase Agreement"
  // as a subsidiary exhibit in their filename
  if (/\blpa\b|side[\s_-]?letter|limited[\s_-]?partner/i.test(lower)) return 'lpa';
  if (/unit[\s_-]?purchase/i.test(lower)) return 'unit-purchase-agreement';
  return null;
}
