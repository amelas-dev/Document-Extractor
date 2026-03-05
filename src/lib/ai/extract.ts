/**
 * Extraction orchestrator — thin facade that delegates to the extractor registry.
 *
 * This file maintains the same public API surface that the API routes expect.
 * All extraction logic lives in extractors/*.ts; this file handles:
 *   - Content preparation (text vs vision vs PDF)
 *   - Routing to the correct extractor via the registry
 *   - Large PDF chunking and merging
 *   - pdfjs worker pre-loading
 */

import { PDFDocument } from 'pdf-lib';
// Pre-load pdfjs-dist worker so pdfjs skips dynamic import("./pdf.worker.mjs")
// which fails under Turbopack's chunk resolution.
// @ts-expect-error — untyped .mjs worker module; exports WorkerMessageHandler
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';

if (typeof (globalThis as Record<string, unknown>).pdfjsWorker === 'undefined') {
  (globalThis as Record<string, unknown>).pdfjsWorker = pdfjsWorker;
}

import type { DocumentType, CitationMap, TransactionCitations, LimitedPartnerCitations, ExtractionResult } from '../types/documents';
import type { ProviderConfig, AIContentBlock } from './provider-types';
import { DEFAULT_MODELS, ProviderAPIError } from './provider-types';
import { retryWithBackoff, isInputTooLargeError } from './utils/retry';
import { safeParseJson, safeParseCitations } from './utils/json-repair';
import type { ContentInput } from './utils/content';

// Registry and extractors
import { getExtractor } from './extractors/registry';
import { extractSinglePass, applyPostExtractionValidation, classifyDocumentText, classifyDocumentVision, extractCitationsStandard } from './extractors/generic';
import { extractExpenseReportParallel as expenseParallel, getPdfPageCount as getPageCount, splitPdfRange } from './extractors/expense-report';

// Re-export types for consumers
export type { UnifiedExtractionResult, CitationResult, PromptOverride, ClassifiedExtraction } from './extractors/types';
import type { UnifiedExtractionResult, CitationResult, PromptOverride } from './extractors/types';

const DEFAULT_CONFIG: ProviderConfig = { provider: 'anthropic', model: DEFAULT_MODELS.anthropic };

const MAX_PDF_PAGES = 50;
const CHUNK_SIZE = 40; // Increased from 25 → 40 for better cross-page context

// ─── Primary Extraction API ─────────────────────────────────────────────────

/**
 * Extract from a single-page PDF (base64 encoded).
 * Routes to the appropriate extractor based on document type hint.
 */
export async function extractFromPdf(
  base64Data: string,
  promptOverride?: PromptOverride,
  documentTypeHint?: string,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<UnifiedExtractionResult> {
  const input: ContentInput = {
    kind: 'blocks',
    blocks: [{ type: 'document', base64: base64Data, mediaType: 'application/pdf' }],
  };
  return routeExtraction(input, promptOverride, documentTypeHint, config);
}

/**
 * Extract from an image file (base64 encoded).
 */
export async function extractFromImage(
  base64Data: string,
  mediaType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif',
  promptOverride?: PromptOverride,
  documentTypeHint?: string,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<UnifiedExtractionResult> {
  const input: ContentInput = {
    kind: 'blocks',
    blocks: [{ type: 'image', base64: base64Data, mediaType }],
  };
  return routeExtraction(input, promptOverride, documentTypeHint, config);
}

/**
 * Extract from raw text content (pre-extracted from PDF/DOCX/XLSX).
 */
export async function extractFromText(
  textContent: string,
  promptOverride?: PromptOverride,
  documentTypeHint?: string,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<UnifiedExtractionResult> {
  const input: ContentInput = { kind: 'text', text: textContent };
  return routeExtraction(input, promptOverride, documentTypeHint, config);
}

// ─── Citation Extraction API ────────────────────────────────────────────────

export async function extractCitationsFromPdf(
  base64Data: string,
  documentType: string,
  data: Record<string, unknown>,
  promptOverride?: PromptOverride,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<CitationResult> {
  const input: ContentInput = {
    kind: 'blocks',
    blocks: [{ type: 'document', base64: base64Data, mediaType: 'application/pdf' }],
  };
  return routeCitations(input, documentType, data, promptOverride, config);
}

export async function extractCitationsFromImage(
  base64Data: string,
  mediaType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif',
  documentType: string,
  data: Record<string, unknown>,
  promptOverride?: PromptOverride,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<CitationResult> {
  const input: ContentInput = {
    kind: 'blocks',
    blocks: [{ type: 'image', base64: base64Data, mediaType }],
  };
  return routeCitations(input, documentType, data, promptOverride, config);
}

export async function extractCitationsFromText(
  textContent: string,
  documentType: string,
  data: Record<string, unknown>,
  promptOverride?: PromptOverride,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<CitationResult> {
  const input: ContentInput = { kind: 'text', text: textContent };
  return routeCitations(input, documentType, data, promptOverride, config);
}

// ─── Expense Report (direct buffer API) ─────────────────────────────────────

export async function extractExpenseReportParallel(
  buffer: Buffer,
  promptOverride?: PromptOverride,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<UnifiedExtractionResult> {
  return expenseParallel(buffer, config);
}

// ─── PDF Utilities (re-exported for route handlers) ─────────────────────────

export async function getPdfPageCount(buffer: Buffer): Promise<number> {
  return getPageCount(buffer);
}

// ─── Large PDF Handling ─────────────────────────────────────────────────────

async function splitPdf(buffer: Buffer, chunkSize: number): Promise<Buffer[]> {
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const chunks: Buffer[] = [];

  for (let start = 0; start < totalPages; start += chunkSize) {
    const end = Math.min(start + chunkSize, totalPages);
    const newDoc = await PDFDocument.create();
    const pages = await newDoc.copyPages(
      srcDoc,
      Array.from({ length: end - start }, (_, i) => start + i)
    );
    for (const page of pages) {
      newDoc.addPage(page);
    }
    const bytes = await newDoc.save();
    chunks.push(Buffer.from(bytes));
  }

  return chunks;
}

function mergeExtractionResults(
  results: UnifiedExtractionResult[],
  chunkPageSize: number
): UnifiedExtractionResult {
  const first = results[0];
  const mergedData = { ...first.data } as unknown as Record<string, unknown>;
  const mergedCitations: CitationMap = {};
  const mergedTxCitations: TransactionCitations[] = [];
  const mergedLpCitations: LimitedPartnerCitations[] = [];
  let anyCitationsMissing = first.citationsFallbackNeeded;

  if (first.citations) Object.assign(mergedCitations, first.citations);
  if (first.transactionCitations) mergedTxCitations.push(...first.transactionCitations);
  if (first.limitedPartnerCitations) mergedLpCitations.push(...first.limitedPartnerCitations);

  for (let i = 1; i < results.length; i++) {
    const chunkResult = results[i];
    const chunkData = chunkResult.data as unknown as Record<string, unknown>;
    const pageOffset = i * chunkPageSize;

    for (const [key, value] of Object.entries(chunkData)) {
      if (key === 'transactions' && Array.isArray(value) && Array.isArray(mergedData.transactions)) {
        mergedData.transactions = [...mergedData.transactions, ...value];
      } else if (key === 'limitedPartners' && Array.isArray(value) && Array.isArray(mergedData.limitedPartners)) {
        mergedData.limitedPartners = [...mergedData.limitedPartners, ...value];
      } else if (value && value !== 'N/A' && (!mergedData[key] || mergedData[key] === 'N/A')) {
        mergedData[key] = value;
      }
    }

    if (chunkResult.citations) {
      for (const [key, citation] of Object.entries(chunkResult.citations)) {
        if (!mergedCitations[key]) {
          mergedCitations[key] = {
            ...citation,
            sourcePage: citation.sourcePage != null ? citation.sourcePage + pageOffset : null,
          };
        }
      }
    }
    if (chunkResult.transactionCitations) {
      mergedTxCitations.push(
        ...chunkResult.transactionCitations.map((tc) => {
          const adjusted: TransactionCitations = {};
          for (const [field, cit] of Object.entries(tc)) {
            const key = field as keyof TransactionCitations;
            adjusted[key] = cit
              ? { ...cit, sourcePage: cit.sourcePage != null ? cit.sourcePage + pageOffset : null }
              : undefined;
          }
          return adjusted;
        })
      );
    }
    if (chunkResult.limitedPartnerCitations) {
      mergedLpCitations.push(
        ...chunkResult.limitedPartnerCitations.map((lc) => {
          const adjusted: LimitedPartnerCitations = {};
          for (const [field, cit] of Object.entries(lc)) {
            const key = field as keyof LimitedPartnerCitations;
            adjusted[key] = cit
              ? { ...cit, sourcePage: cit.sourcePage != null ? cit.sourcePage + pageOffset : null }
              : undefined;
          }
          return adjusted;
        })
      );
    }

    if (chunkResult.citationsFallbackNeeded) anyCitationsMissing = true;
  }

  return {
    documentType: first.documentType,
    data: mergedData as unknown as ExtractionResult,
    citations: Object.keys(mergedCitations).length > 0 ? mergedCitations : null,
    transactionCitations: mergedTxCitations.length > 0 ? mergedTxCitations : null,
    limitedPartnerCitations: mergedLpCitations.length > 0 ? mergedLpCitations : null,
    citationsFallbackNeeded: anyCitationsMissing,
  };
}

/** Wrapper that adaptively splits a PDF chunk in half if it exceeds the API token limit. */
async function extractFromPdfWithSizeRetry(
  chunkBuffer: Buffer,
  promptOverride?: PromptOverride,
  documentTypeHint?: string,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<UnifiedExtractionResult> {
  try {
    return await extractFromPdf(chunkBuffer.toString('base64'), promptOverride, documentTypeHint, config);
  } catch (error) {
    if (!isInputTooLargeError(error)) throw error;
  }

  const pageCount = await getPageCount(chunkBuffer);
  if (pageCount <= 1) {
    throw new Error('A single PDF page exceeds the API token limit. This document cannot be processed.');
  }

  const halfSize = Math.ceil(pageCount / 2);
  const subChunks = await splitPdf(chunkBuffer, halfSize);
  console.log(`Chunk (${pageCount} pages) too large, splitting into ${subChunks.length} sub-chunks of ~${halfSize} pages...`);

  const subResults: UnifiedExtractionResult[] = [];
  for (const sub of subChunks) {
    subResults.push(await extractFromPdfWithSizeRetry(sub, promptOverride, documentTypeHint, config));
  }

  return mergeExtractionResults(subResults, halfSize);
}

export async function extractFromLargePdf(
  buffer: Buffer,
  promptOverride?: PromptOverride,
  documentTypeHint?: string,
  config: ProviderConfig = DEFAULT_CONFIG,
): Promise<UnifiedExtractionResult> {
  const pageCount = await getPageCount(buffer);

  if (pageCount <= MAX_PDF_PAGES) {
    return extractFromPdfWithSizeRetry(buffer, promptOverride, documentTypeHint, config);
  }

  // Pre-classify using first chunk
  const chunks = await splitPdf(buffer, CHUNK_SIZE);
  let cachedTypeHint = documentTypeHint;
  if (!promptOverride && !cachedTypeHint) {
    cachedTypeHint = (await classifyDocumentVision([
      { type: 'document', base64: chunks[0].toString('base64'), mediaType: 'application/pdf' },
    ], config)) ?? undefined;
  }

  // Try full PDF first
  try {
    console.log(`PDF has ${pageCount} pages (above ${MAX_PDF_PAGES} threshold). Trying full PDF first...`);
    return await extractFromPdf(buffer.toString('base64'), promptOverride, cachedTypeHint, config);
  } catch (error) {
    if (isInputTooLargeError(error)) {
      console.warn(`Full PDF (${pageCount} pages) too large for API, falling back to chunked extraction...`);
    } else {
      throw error;
    }
  }

  // Chunked extraction with cross-chunk context
  const firstResult = await retryWithBackoff(
    () => extractFromPdfWithSizeRetry(chunks[0], promptOverride, cachedTypeHint, config),
    { maxRetries: 3, initialDelayMs: 3000 }
  );

  if (chunks.length === 1) {
    return firstResult;
  }

  const classifiedType = firstResult.documentType;
  const CHUNK_CONCURRENCY = 2;
  const failedChunks: number[] = [];

  const allResults: { result: UnifiedExtractionResult; pageOffset: number }[] = [
    { result: firstResult, pageOffset: 0 },
  ];

  const remainingChunks = chunks.slice(1).map((chunk, idx) => ({ chunk, index: idx + 1 }));

  for (let batch = 0; batch < remainingChunks.length; batch += CHUNK_CONCURRENCY) {
    const batchItems = remainingChunks.slice(batch, batch + CHUNK_CONCURRENCY);

    const results = await Promise.allSettled(
      batchItems.map(({ chunk, index }) =>
        retryWithBackoff(
          () => extractFromPdfWithSizeRetry(chunk, promptOverride, classifiedType, config),
          { maxRetries: 3, initialDelayMs: 3000 }
        ).then((result) => ({ result, index }))
      )
    );

    for (const settled of results) {
      if (settled.status === 'rejected') {
        const failedIndex = batchItems[results.indexOf(settled)]?.index ?? -1;
        console.error(`Failed to extract from PDF chunk ${failedIndex + 1}/${chunks.length} after retries:`, settled.reason);
        failedChunks.push(failedIndex + 1);
        continue;
      }

      const { result: chunkResult, index: chunkIndex } = settled.value;
      allResults.push({ result: chunkResult, pageOffset: chunkIndex * CHUNK_SIZE });
    }
  }

  if (failedChunks.length > 0) {
    console.warn(`Data extraction completed with ${failedChunks.length} failed chunk(s): ${failedChunks.join(', ')}`);
  }

  // Merge all results
  const mergedData = { ...allResults[0].result.data } as unknown as Record<string, unknown>;
  const mergedCitations: CitationMap = {};
  const mergedTxCitations: TransactionCitations[] = [];
  const mergedLpCitations: LimitedPartnerCitations[] = [];
  let anyCitationsMissing = allResults[0].result.citationsFallbackNeeded || failedChunks.length > 0;

  if (allResults[0].result.citations) Object.assign(mergedCitations, allResults[0].result.citations);
  if (allResults[0].result.transactionCitations) mergedTxCitations.push(...allResults[0].result.transactionCitations);
  if (allResults[0].result.limitedPartnerCitations) mergedLpCitations.push(...allResults[0].result.limitedPartnerCitations);

  for (let i = 1; i < allResults.length; i++) {
    const { result: chunkResult, pageOffset } = allResults[i];
    const chunkData = chunkResult.data as unknown as Record<string, unknown>;

    for (const [key, value] of Object.entries(chunkData)) {
      if (key === 'transactions' && Array.isArray(value) && Array.isArray(mergedData.transactions)) {
        mergedData.transactions = [...mergedData.transactions, ...value];
      } else if (key === 'limitedPartners' && Array.isArray(value) && Array.isArray(mergedData.limitedPartners)) {
        mergedData.limitedPartners = [...mergedData.limitedPartners, ...value];
      } else if (value && value !== 'N/A' && (!mergedData[key] || mergedData[key] === 'N/A')) {
        mergedData[key] = value;
      }
    }

    if (chunkResult.citations) {
      for (const [key, citation] of Object.entries(chunkResult.citations)) {
        if (!mergedCitations[key]) {
          mergedCitations[key] = {
            ...citation,
            sourcePage: citation.sourcePage != null ? citation.sourcePage + pageOffset : null,
          };
        }
      }
    }
    if (chunkResult.transactionCitations) {
      mergedTxCitations.push(
        ...chunkResult.transactionCitations.map((tc) => {
          const adjusted: TransactionCitations = {};
          for (const [field, cit] of Object.entries(tc)) {
            const key = field as keyof TransactionCitations;
            adjusted[key] = cit
              ? { ...cit, sourcePage: cit.sourcePage != null ? cit.sourcePage + pageOffset : null }
              : undefined;
          }
          return adjusted;
        })
      );
    }
    if (chunkResult.limitedPartnerCitations) {
      mergedLpCitations.push(
        ...chunkResult.limitedPartnerCitations.map((lc) => {
          const adjusted: LimitedPartnerCitations = {};
          for (const [field, cit] of Object.entries(lc)) {
            const key = field as keyof LimitedPartnerCitations;
            adjusted[key] = cit
              ? { ...cit, sourcePage: cit.sourcePage != null ? cit.sourcePage + pageOffset : null }
              : undefined;
          }
          return adjusted;
        })
      );
    }

    if (chunkResult.citationsFallbackNeeded) anyCitationsMissing = true;
  }

  return {
    documentType: firstResult.documentType,
    data: mergedData as unknown as ExtractionResult,
    citations: Object.keys(mergedCitations).length > 0 ? mergedCitations : null,
    transactionCitations: mergedTxCitations.length > 0 ? mergedTxCitations : null,
    limitedPartnerCitations: mergedLpCitations.length > 0 ? mergedLpCitations : null,
    citationsFallbackNeeded: anyCitationsMissing,
  };
}

export async function extractCitationsFromLargePdf(
  buffer: Buffer,
  documentType: string,
  data: Record<string, unknown>,
  promptOverride?: PromptOverride,
  config: ProviderConfig = DEFAULT_CONFIG
): Promise<CitationResult> {
  // Always try entire PDF first
  try {
    return await extractCitationsFromPdf(
      buffer.toString('base64'), documentType, data, promptOverride, config
    );
  } catch (error) {
    if (!isInputTooLargeError(error)) throw error;
    console.warn('PDF too large for single citation request, falling back to chunked approach...');
  }

  // Chunked fallback
  const chunks = await splitPdf(buffer, CHUNK_SIZE);
  const CHUNK_CONCURRENCY = 2;
  const mergedCitations: CitationMap = {};
  const mergedTxCitations: TransactionCitations[] = [];
  const mergedLpCitations: LimitedPartnerCitations[] = [];

  const transactions = data.transactions as Array<Record<string, unknown>> | undefined;
  const txPerChunk = transactions && transactions.length > 0
    ? Math.ceil(transactions.length / chunks.length) : 0;

  const limitedPartners = data.limitedPartners as Array<Record<string, unknown>> | undefined;
  const lpPerChunk = limitedPartners && limitedPartners.length > 0
    ? Math.ceil(limitedPartners.length / chunks.length) : 0;

  const chunkItems: Array<{ chunkIndex: number; chunkData: Record<string, unknown>; chunkBuffer: Buffer }> = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunkData: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if (key === 'transactions' && txPerChunk > 0) {
        const txSlice = (transactions || []).slice(i * txPerChunk, (i + 1) * txPerChunk);
        if (txSlice.length > 0) chunkData.transactions = txSlice;
      } else if (key === 'limitedPartners' && lpPerChunk > 0) {
        const lpSlice = (limitedPartners || []).slice(i * lpPerChunk, (i + 1) * lpPerChunk);
        if (lpSlice.length > 0) chunkData.limitedPartners = lpSlice;
      } else {
        chunkData[key] = value;
      }
    }
    chunkItems.push({ chunkIndex: i, chunkData, chunkBuffer: chunks[i] });
  }

  for (let batch = 0; batch < chunkItems.length; batch += CHUNK_CONCURRENCY) {
    const batchItems = chunkItems.slice(batch, batch + CHUNK_CONCURRENCY);
    const results = await Promise.allSettled(
      batchItems.map(({ chunkIndex, chunkData, chunkBuffer }) =>
        retryWithBackoff(
          () => extractCitationsFromPdf(
            chunkBuffer.toString('base64'), documentType, chunkData, promptOverride, config
          ),
          { maxRetries: 2, initialDelayMs: 3000 }
        ).then((result) => ({ result, chunkIndex }))
      )
    );

    for (const settled of results) {
      if (settled.status === 'rejected') continue;
      const { result, chunkIndex } = settled.value;
      const pageOffset = chunkIndex * CHUNK_SIZE;

      if (result.citations) {
        for (const [key, cit] of Object.entries(result.citations)) {
          if (!mergedCitations[key]) {
            mergedCitations[key] = {
              ...cit,
              sourcePage: cit.sourcePage != null ? cit.sourcePage + pageOffset : null,
            };
          }
        }
      }
      if (result.transactionCitations) {
        mergedTxCitations.push(
          ...result.transactionCitations.map((tc) => {
            const adjusted: TransactionCitations = {};
            for (const [field, cit] of Object.entries(tc)) {
              const key = field as keyof TransactionCitations;
              adjusted[key] = cit
                ? { ...cit, sourcePage: cit.sourcePage != null ? cit.sourcePage + pageOffset : null }
                : undefined;
            }
            return adjusted;
          })
        );
      }
      if (result.limitedPartnerCitations) {
        mergedLpCitations.push(
          ...result.limitedPartnerCitations.map((lc) => {
            const adjusted: LimitedPartnerCitations = {};
            for (const [field, cit] of Object.entries(lc)) {
              const key = field as keyof LimitedPartnerCitations;
              adjusted[key] = cit
                ? { ...cit, sourcePage: cit.sourcePage != null ? cit.sourcePage + pageOffset : null }
                : undefined;
            }
            return adjusted;
          })
        );
      }
    }
  }

  return {
    citations: Object.keys(mergedCitations).length > 0 ? mergedCitations : null,
    transactionCitations: mergedTxCitations.length > 0 ? mergedTxCitations : null,
    limitedPartnerCitations: mergedLpCitations.length > 0 ? mergedLpCitations : null,
  };
}

// ─── Internal Routing ───────────────────────────────────────────────────────

/** Check if text contains enough LPA signals to justify the LPA parallel extraction path. */
function textContentHasLpaSignals(text: string): boolean {
  const lower = text.toLowerCase().substring(0, 5000);
  const lpaSignals = [
    'limited partnership agreement', 'general partner', 'capital commitment',
    'limited partner', 'capital contribution', 'distribution waterfall', 'carried interest',
  ];
  return lpaSignals.filter(s => lower.includes(s)).length >= 2;
}

/**
 * Route extraction to the appropriate extractor based on document type hint.
 * If no hint is provided, classifies first then routes.
 */
async function routeExtraction(
  input: ContentInput,
  promptOverride: PromptOverride | undefined,
  documentTypeHint: string | undefined,
  config: ProviderConfig,
): Promise<UnifiedExtractionResult> {
  let typeHint = documentTypeHint;

  // If no hint, classify first
  if (!promptOverride && !typeHint) {
    if (input.kind === 'text') {
      typeHint = (await classifyDocumentText(input.text, config)) ?? undefined;
    } else {
      typeHint = (await classifyDocumentVision(input.blocks, config)) ?? undefined;
    }
  }

  // Look up extractor from registry
  if (typeHint) {
    const extractor = getExtractor(typeHint as DocumentType);
    if (extractor) {
      try {
        return await extractor.extract(input, promptOverride, config);
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        // Truncation fallback: if single-pass was truncated on LPA-like text, try parallel path
        if (
          msg.includes('truncated and could not be repaired') &&
          !promptOverride &&
          input.kind === 'text' &&
          textContentHasLpaSignals(input.text)
        ) {
          console.warn('Single-pass extraction truncated on LPA-like document. Falling back to LPA parallel path.');
          const lpaExtractor = getExtractor('lpa');
          if (lpaExtractor) {
            return lpaExtractor.extract(input, undefined, config);
          }
        }
        throw error;
      }
    }
  }

  // No registered extractor found — use generic single-pass
  try {
    const result = await extractSinglePass(input, promptOverride, typeHint, config);
    return applyPostExtractionValidation(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg.includes('Failed to parse extraction response')) {
      console.warn('Response had malformed JSON, retrying once...', msg);
      await new Promise((r) => setTimeout(r, 2000));
      const result = await extractSinglePass(input, promptOverride, typeHint, config);
      return applyPostExtractionValidation(result);
    }
    if (
      msg.includes('truncated and could not be repaired') &&
      !promptOverride &&
      input.kind === 'text' &&
      textContentHasLpaSignals(input.text)
    ) {
      console.warn('Single-pass extraction truncated on LPA-like document. Falling back to LPA parallel path.');
      const lpaExtractor = getExtractor('lpa');
      if (lpaExtractor) {
        return lpaExtractor.extract(input, undefined, config);
      }
    }
    throw error;
  }
}

/**
 * Route citation extraction to the appropriate extractor.
 */
async function routeCitations(
  input: ContentInput,
  documentType: string,
  data: Record<string, unknown>,
  promptOverride: PromptOverride | undefined,
  config: ProviderConfig,
): Promise<CitationResult> {
  const extractor = getExtractor(documentType as DocumentType);
  if (extractor) {
    return extractor.extractCitations(input, data, promptOverride, config);
  }

  // Fallback to generic citation extraction
  return extractCitationsStandard(input, documentType, data, promptOverride, config);
}
