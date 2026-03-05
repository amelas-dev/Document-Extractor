/**
 * Extractor Registry — maps document types to their extraction strategies.
 *
 * Adding a new document type:
 * 1. Create a new file in extractors/ implementing ExtractorStrategy
 * 2. Import and register it in this file
 * 3. Done — no changes needed to extract.ts or API routes
 */

import type { DocumentType } from '../../types/documents';
import type { ExtractorStrategy, DetectionResult } from './types';

// Import all extractors
import { lpaExtractor } from './lpa';
import { promissoryNoteExtractor } from './promissory-note';
import { expenseReportExtractor } from './expense-report';
import { k1Extractor } from './k1';
import {
  bankStatementExtractor,
  loanStatementExtractor,
  agreementExtractor,
  valuationExtractor,
  unitPurchaseExtractor,
} from './generic';

// ─── Registry ───────────────────────────────────────────────────────────────

const strategies = new Map<DocumentType, ExtractorStrategy>();

function register(strategy: ExtractorStrategy): void {
  strategies.set(strategy.type, strategy);
}

// Register all built-in extractors
register(lpaExtractor);
register(promissoryNoteExtractor);
register(expenseReportExtractor);
register(k1Extractor);
register(bankStatementExtractor);
register(loanStatementExtractor);
register(agreementExtractor);
register(valuationExtractor);
register(unitPurchaseExtractor);

// ─── Lookup ─────────────────────────────────────────────────────────────────

/** Get an extractor for a known document type */
export function getExtractor(docType: DocumentType): ExtractorStrategy | undefined {
  return strategies.get(docType);
}

/** Get all registered extractors */
export function getAllExtractors(): ExtractorStrategy[] {
  return [...strategies.values()];
}

/** Get all registered document types */
export function getRegisteredTypes(): DocumentType[] {
  return [...strategies.keys()];
}

// ─── Detection ──────────────────────────────────────────────────────────────

/**
 * Detect document type from filename patterns.
 * Checks all registered extractors' filename patterns, sorted by priority.
 */
export function detectFromFilename(fileName: string): DocumentType | null {
  const lower = fileName.toLowerCase();
  const sorted = getAllExtractors().sort((a, b) => b.detection.priority - a.detection.priority);

  // Special case: filename has dollar amount like "$6,092.32" → expense report
  // (unless it matches a more specific type)
  if (/\$[\d,]+\.\d{2}/.test(fileName) && !/k[\s_-]?1|schedule|statement|loan|valuation/i.test(lower)) {
    return 'expense-report';
  }

  for (const extractor of sorted) {
    for (const pattern of extractor.detection.filenamePatterns) {
      if (pattern.test(lower)) {
        // Special override: if filename says UPA but text-level signals might indicate LPA,
        // we return the filename match here; the caller can override with text classification.
        return extractor.type;
      }
    }
  }

  return null;
}

/**
 * Detect document type from text content using anchor matching.
 * Checks all registered extractors' text anchors, returns best match.
 */
export function detectFromText(text: string): DetectionResult | null {
  const lower = text.toLowerCase().substring(0, 10000); // Only check first 10K chars
  const sorted = getAllExtractors().sort((a, b) => b.detection.priority - a.detection.priority);

  let bestMatch: DetectionResult | null = null;

  for (const extractor of sorted) {
    const { textAnchors, minAnchorHits } = extractor.detection;
    let hits = 0;
    for (const anchor of textAnchors) {
      if (lower.includes(anchor)) hits++;
    }

    if (hits >= minAnchorHits) {
      const confidence = Math.min(hits / textAnchors.length, 1.0);
      if (!bestMatch || confidence > bestMatch.confidence) {
        bestMatch = {
          match: true,
          confidence,
          documentType: extractor.type,
        };
      }
    }
  }

  return bestMatch;
}

/**
 * Combined detection: filename first, then text content fallback.
 * Returns the document type or null if unclassified.
 */
export function detectDocumentType(fileName: string, text: string): DocumentType | null {
  const filenameResult = detectFromFilename(fileName);

  // Special handling: if filename says UPA but text signals LPA, trust text
  if (filenameResult === 'unit-purchase-agreement') {
    const textResult = detectFromText(text);
    if (textResult?.documentType === 'lpa') {
      console.log('Classification override: filename="unit-purchase-agreement", text signals="lpa". Using "lpa".');
      return 'lpa';
    }
  }

  if (filenameResult) return filenameResult;

  // Fall back to text-based classification
  const textResult = detectFromText(text);
  return textResult?.documentType ?? null;
}
