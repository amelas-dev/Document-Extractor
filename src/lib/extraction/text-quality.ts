import { DocumentType } from '../types/documents';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface TextQualityResult {
  usable: boolean;
  charsPerPage: number;
  printableRatio: number;
  anchorHitCount: number;
  recommendation: 'deterministic' | 'ocr-fallback' | 'vision-fallback';
}

// ─── Anchors per Document Type ──────────────────────────────────────────────

/** Expected text anchors per document type. If enough are present, the text
 *  is likely usable for deterministic extraction. */
const DOC_TYPE_ANCHORS: Partial<Record<DocumentType, string[]>> = {
  'bank-statement': [
    'balance', 'deposit', 'withdrawal', 'account', 'statement',
    'opening', 'closing', 'total', 'credit', 'debit', 'transaction',
  ],
  'loan-statement': [
    'balance', 'payment', 'principal', 'interest', 'due', 'loan',
    'maturity', 'account', 'amount', 'statement',
  ],
  'schedule-k1': [
    'schedule k-1', 'form 1065', 'partner', 'partnership',
    'ordinary business', 'capital account', 'ein', 'box',
    'income', 'deduction', 'credit',
  ],
  'agreement': [
    'agreement', 'principal', 'interest', 'maturity', 'lender',
    'borrower', 'investor', 'governing law', 'covenant',
  ],
  'valuation': [
    'valuation', 'nav', 'net asset value', 'cost basis', 'irr',
    'moic', 'fair value', 'market value', 'unrealized',
  ],
  'promissory-note': [
    'promissory note', 'principal', 'payee', 'maker', 'interest',
    'maturity', 'due', 'pay', 'default',
  ],
  'unit-purchase-agreement': [
    'purchase', 'agreement', 'buyer', 'seller', 'unit', 'closing',
    'consideration', 'representations', 'indemnification',
  ],
  'lpa': [
    'limited partnership', 'general partner', 'capital commitment',
    'distribution', 'waterfall', 'management fee', 'carried interest',
    'clawback', 'limited partner',
  ],
};

// ─── Quality Assessment ─────────────────────────────────────────────────────

/**
 * Assess whether extracted text is usable for deterministic field extraction.
 *
 * Routes to:
 * - `deterministic`: text is clean and anchors are present
 * - `ocr-fallback`: text is sparse/garbage (scanned PDF, corrupted extraction)
 * - `vision-fallback`: text exists but doesn't match expected document structure
 */
export function assessTextQuality(
  text: string,
  documentType: DocumentType,
  pageCount: number
): TextQualityResult {
  const safePageCount = Math.max(pageCount, 1);
  const charsPerPage = text.length / safePageCount;

  // Printable ratio: count printable ASCII + common extended chars
  let printable = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    // Printable ASCII (32-126), newline (10), carriage return (13), tab (9)
    if ((code >= 32 && code <= 126) || code === 10 || code === 13 || code === 9) {
      printable++;
    }
  }
  const printableRatio = text.length > 0 ? printable / text.length : 0;

  // Anchor hit count
  const anchors = DOC_TYPE_ANCHORS[documentType] || [];
  const lowerText = text.toLowerCase();
  let anchorHitCount = 0;
  for (const anchor of anchors) {
    if (lowerText.includes(anchor)) {
      anchorHitCount++;
    }
  }

  // Decision thresholds
  let recommendation: TextQualityResult['recommendation'];

  if (charsPerPage < 100 || printableRatio < 0.7) {
    // Very sparse or mostly garbage — likely a scanned document
    recommendation = 'ocr-fallback';
  } else if (anchorHitCount < 2) {
    // Text exists but doesn't match expected structure — might be wrong doc type
    recommendation = 'vision-fallback';
  } else {
    recommendation = 'deterministic';
  }

  return {
    usable: recommendation === 'deterministic',
    charsPerPage,
    printableRatio,
    anchorHitCount,
    recommendation,
  };
}
