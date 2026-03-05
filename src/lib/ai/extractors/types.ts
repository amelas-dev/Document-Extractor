import type { DocumentType, ExtractionResult, CitationMap, TransactionCitations, LimitedPartnerCitations, ValidationIssue, FieldEvidence } from '../../types/documents';
import type { ProviderConfig, AIContentBlock } from '../provider-types';
import type { ContentInput } from '../utils/content';

// ─── Core Result Types ──────────────────────────────────────────────────────

export interface ClassifiedExtraction {
  documentType: DocumentType;
  data: ExtractionResult;
  citations?: CitationMap | null;
  transactionCitations?: TransactionCitations[] | null;
  limitedPartnerCitations?: LimitedPartnerCitations[] | null;
  citationsFallbackNeeded?: boolean;
}

export interface CitationResult {
  citations: CitationMap | null;
  transactionCitations: TransactionCitations[] | null;
  limitedPartnerCitations: LimitedPartnerCitations[] | null;
}

export interface UnifiedExtractionResult {
  documentType: DocumentType;
  data: ExtractionResult;
  citations: CitationMap | null;
  transactionCitations: TransactionCitations[] | null;
  limitedPartnerCitations: LimitedPartnerCitations[] | null;
  citationsFallbackNeeded: boolean;
  validationIssues?: ValidationIssue[];
  deterministicEvidence?: Record<string, FieldEvidence>;
  deterministicCitationFields?: string[];
  jsonRepairApplied?: boolean;
}

export interface PromptOverride {
  system: string;
  user: string;
}

// ─── Detection Signals ──────────────────────────────────────────────────────

export interface DetectionSignals {
  /** Regex patterns to match against lowercased filename */
  filenamePatterns: RegExp[];
  /** Text anchors to search for in document content (lowercased) */
  textAnchors: string[];
  /** Minimum number of text anchors that must match */
  minAnchorHits: number;
  /** Higher priority extractors are checked first (prevents LPA catching UPA, etc.) */
  priority: number;
}

export interface DetectionResult {
  match: boolean;
  confidence: number;
  documentType: DocumentType;
}

// ─── Extractor Strategy Interface ───────────────────────────────────────────

/**
 * Strategy interface for document type extractors.
 * Each financial document type implements this to handle its extraction logic.
 *
 * New document types are added by:
 * 1. Creating a new file in extractors/
 * 2. Implementing this interface
 * 3. Registering in the registry
 */
export interface ExtractorStrategy {
  /** The document type this extractor handles */
  readonly type: DocumentType;

  /** Detection signals for auto-classifying documents to this extractor */
  readonly detection: DetectionSignals;

  /**
   * Extract data from document content.
   * Implementations may use deterministic, AI, or hybrid approaches.
   */
  extract(
    input: ContentInput,
    promptOverride: PromptOverride | undefined,
    config: ProviderConfig,
  ): Promise<UnifiedExtractionResult>;

  /**
   * Extract citations for previously extracted data.
   * Called as a background/progressive task after extract() completes.
   */
  extractCitations(
    input: ContentInput,
    data: Record<string, unknown>,
    promptOverride: PromptOverride | undefined,
    config: ProviderConfig,
  ): Promise<CitationResult>;
}
