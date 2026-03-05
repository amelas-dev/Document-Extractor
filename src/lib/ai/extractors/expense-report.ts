/**
 * Expense Report extractor — three-phase parallel pipeline.
 *
 * Phase 1 (parallel): Extract header/line items from summary pages + receipt batches
 * Phase 2 (sequential): Text-only audit matching of line items ↔ receipts
 *
 * Typical 100-page report: ~25-40 seconds (vs ~8 minutes with sequential chunked path).
 */

import { PDFDocument } from 'pdf-lib';
import { PDFParse } from 'pdf-parse';
import type {
  ExpenseLineItem,
  ReceiptExtraction,
  AuditLineResult,
  AuditSummary,
  ExpenseReportExtraction,
  ExtractionResult,
} from '../../types/documents';
import { getExpenseHeaderPrompt, getExpenseReceiptBatchPrompt, getExpenseAuditPrompt } from '../prompts';
import { rateLimitedCall } from '../token-budget';
import type { ProviderConfig, AIContentBlock } from '../provider-types';
import { extractJsonStr, safeParseJson } from '../utils/json-repair';
import { retryWithBackoff } from '../utils/retry';
import type { ContentInput } from '../utils/content';
import type { ExtractorStrategy, UnifiedExtractionResult, CitationResult, PromptOverride } from './types';

// ─── PDF Utilities ──────────────────────────────────────────────────────────

async function getPdfPageCount(buffer: Buffer): Promise<number> {
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  return pdfDoc.getPageCount();
}

async function splitPdfRange(buffer: Buffer, startPage: number, endPage: number): Promise<Buffer> {
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const clampedEnd = Math.min(endPage, totalPages);
  if (startPage >= clampedEnd) {
    throw new Error(`Invalid PDF range: start=${startPage}, end=${endPage}, total=${totalPages}`);
  }
  const newDoc = await PDFDocument.create();
  const pages = await newDoc.copyPages(
    srcDoc,
    Array.from({ length: clampedEnd - startPage }, (_, i) => startPage + i)
  );
  for (const page of pages) {
    newDoc.addPage(page);
  }
  const bytes = await newDoc.save();
  return Buffer.from(bytes);
}

// ─── Interfaces ─────────────────────────────────────────────────────────────

interface ExpenseHeaderResult {
  employeeName: string;
  reportName: string;
  reportId: string;
  reportTotal: string;
  submissionDate: string;
  approvalStatus: string;
  approverName: string;
  department: string;
  expenseLineItems: ExpenseLineItem[];
}

interface ExpenseReceiptBatchResult {
  receipts: ReceiptExtraction[];
}

// ─── Phase 1a: Header Extraction ────────────────────────────────────────────

async function extractExpenseHeader(
  summaryBuffer: Buffer,
  config: ProviderConfig,
): Promise<ExpenseHeaderResult> {
  const callStart = Date.now();
  console.log('[expense-header] Starting header extraction from summary pages...');
  const { system, user } = getExpenseHeaderPrompt();
  const base64 = summaryBuffer.toString('base64');
  console.log(`[expense-header] PDF base64 size: ${(base64.length / 1024).toFixed(0)}KB, sending to API (effort: low)...`);

  const response = await rateLimitedCall({
    model: config.model,
    max_tokens: 16384,
    thinking: { type: 'disabled' },
    output_config: { effort: 'low' },
    system,
    cache_control_on_system: true,
    messages: [{
      role: 'user',
      content: [
        { type: 'document', base64, mediaType: 'application/pdf' } as AIContentBlock,
        { type: 'text', text: user },
      ],
    }],
  }, config, 'create');

  console.log(`[expense-header] API response received in ${((Date.now() - callStart) / 1000).toFixed(1)}s, stop_reason: ${response.stopReason}`);
  const text = response.text;
  const jsonStr = extractJsonStr(text);
  const parsed = safeParseJson<ExpenseHeaderResult>(jsonStr, 'expense header');
  if (!parsed) throw new Error('Failed to parse expense header extraction response');

  if (!parsed.expenseLineItems) parsed.expenseLineItems = [];
  console.log(`[expense-header] Done in ${((Date.now() - callStart) / 1000).toFixed(1)}s — found ${parsed.expenseLineItems.length} line items`);

  return parsed;
}

// ─── Phase 1b: Receipt Batch Extraction ─────────────────────────────────────

async function extractExpenseReceipts(
  batchBuffer: Buffer,
  batchIndex: number,
  pageOffset: number,
  config: ProviderConfig,
): Promise<ExpenseReceiptBatchResult> {
  const callStart = Date.now();
  console.log(`[expense-receipts] Batch ${batchIndex}: starting extraction (pages from offset ${pageOffset})...`);
  const { system, user } = getExpenseReceiptBatchPrompt(pageOffset);
  const base64 = batchBuffer.toString('base64');
  console.log(`[expense-receipts] Batch ${batchIndex}: PDF base64 size: ${(base64.length / 1024).toFixed(0)}KB, sending to API (thinking: off, effort: low)...`);

  const response = await rateLimitedCall({
    model: config.model,
    max_tokens: 8192,
    thinking: { type: 'disabled' },
    output_config: { effort: 'low' },
    system,
    cache_control_on_system: true,
    messages: [{
      role: 'user',
      content: [
        { type: 'document', base64, mediaType: 'application/pdf' } as AIContentBlock,
        { type: 'text', text: user },
      ],
    }],
  }, config, 'create');

  console.log(`[expense-receipts] Batch ${batchIndex}: API response in ${((Date.now() - callStart) / 1000).toFixed(1)}s, stop_reason: ${response.stopReason}`);
  const text = response.text;
  const jsonStr = extractJsonStr(text);
  const parsed = safeParseJson<ExpenseReceiptBatchResult>(jsonStr, `receipt batch ${batchIndex}`);
  if (!parsed) {
    console.warn(`[expense-receipts] Batch ${batchIndex}: FAILED to parse response, returning empty`);
    return { receipts: [] };
  }

  const receiptCount = parsed.receipts?.length || 0;
  console.log(`[expense-receipts] Batch ${batchIndex}: Done in ${((Date.now() - callStart) / 1000).toFixed(1)}s — found ${receiptCount} receipts`);
  return { receipts: parsed.receipts || [] };
}

// ─── Phase 2: Audit Matching ────────────────────────────────────────────────

async function extractExpenseAudit(
  lineItems: ExpenseLineItem[],
  receipts: ReceiptExtraction[],
  config: ProviderConfig,
): Promise<{ auditResults: AuditLineResult[]; auditSummary: AuditSummary }> {
  const callStart = Date.now();
  console.log(`[expense-audit] Starting text-only audit matching: ${lineItems.length} line items vs ${receipts.length} receipts...`);
  const lineItemsJson = JSON.stringify(lineItems);
  const receiptsJson = JSON.stringify(receipts);
  const { system, user } = getExpenseAuditPrompt(lineItemsJson, receiptsJson, lineItems.length, receipts.length);

  console.log(`[expense-audit] Input sizes: lineItems JSON ${(lineItemsJson.length / 1024).toFixed(1)}KB, receipts JSON ${(receiptsJson.length / 1024).toFixed(1)}KB`);
  console.log(`[expense-audit] Sending to API (thinking: enabled 8K budget, effort: low)...`);

  const response = await rateLimitedCall({
    model: config.model,
    max_tokens: 16384,
    thinking: { type: 'enabled', budget_tokens: 8192 },
    output_config: { effort: 'low' },
    system,
    messages: [{ role: 'user', content: user }],
  }, config, 'create');

  console.log(`[expense-audit] API response received in ${((Date.now() - callStart) / 1000).toFixed(1)}s, stop_reason: ${response.stopReason}`);
  const text = response.text;

  let jsonStr: string;
  try {
    jsonStr = extractJsonStr(text);
  } catch {
    console.error(`[expense-audit] Failed to extract JSON from response. Full text:\n${text.substring(0, 2000)}`);
    throw new Error('Audit response was not valid JSON');
  }

  const parsed = safeParseJson<{ auditResults?: AuditLineResult[]; auditSummary?: AuditSummary }>(jsonStr, 'expense audit');
  if (!parsed) {
    console.error(`[expense-audit] JSON parsed as null. Raw JSON string (first 1000): ${jsonStr.substring(0, 1000)}`);
    throw new Error('Failed to parse expense audit response');
  }

  const matched = parsed.auditSummary?.matched || 0;
  const mismatches = parsed.auditSummary?.amountMismatches || 0;
  const missing = parsed.auditSummary?.missingReceipts || 0;
  console.log(`[expense-audit] Done in ${((Date.now() - callStart) / 1000).toFixed(1)}s — ${matched} matched, ${mismatches} mismatches, ${missing} missing receipts`);

  return {
    auditResults: parsed.auditResults || [],
    auditSummary: parsed.auditSummary || {
      totalLineItems: lineItems.length,
      matched: 0,
      amountMismatches: 0,
      missingReceipts: lineItems.length,
      unmatchedReceipts: receipts.length,
      reportTotal: '0',
      receiptTotal: '0',
      isClean: false,
    },
  };
}

// ─── Summary Page Detection ─────────────────────────────────────────────────

async function detectSummaryPageCount(buffer: Buffer, maxScanPages = 20): Promise<number> {
  const DEFAULT_SUMMARY_PAGES = 5;
  try {
    const parser = new PDFParse({ data: buffer, verbosity: 0 });
    const result = await parser.getText();
    await parser.destroy();

    for (const page of result.pages) {
      if (page.num > maxScanPages) break;
      const text = page.text.toLowerCase();
      if (text.includes('report total')) {
        console.log(`[expense-parallel] Detected summary ends at page ${page.num} ("Report Total" found)`);
        return page.num;
      }
    }

    console.warn(`[expense-parallel] "Report Total" not found in first ${maxScanPages} pages, falling back to ${DEFAULT_SUMMARY_PAGES}`);
    return DEFAULT_SUMMARY_PAGES;
  } catch (err) {
    console.warn(`[expense-parallel] Text scan failed, falling back to ${DEFAULT_SUMMARY_PAGES}:`, err);
    return DEFAULT_SUMMARY_PAGES;
  }
}

// ─── Main Parallel Pipeline ─────────────────────────────────────────────────

async function extractExpenseReportParallel(
  buffer: Buffer,
  config: ProviderConfig,
): Promise<UnifiedExtractionResult> {
  const startTime = Date.now();
  const pageCount = await getPdfPageCount(buffer);
  console.log(`[expense-parallel] ========================================`);
  console.log(`[expense-parallel] Starting parallel extraction: ${pageCount} pages`);
  console.log(`[expense-parallel] ========================================`);

  const SUMMARY_PAGES = Math.min(await detectSummaryPageCount(buffer), pageCount);
  const RECEIPT_BATCH_SIZE = 10;

  // Split PDF
  console.log(`[expense-parallel] Splitting PDF: summary pages 1-${SUMMARY_PAGES}...`);
  const splitStart = Date.now();
  const summaryBuffer = await splitPdfRange(buffer, 0, SUMMARY_PAGES);
  console.log(`[expense-parallel] Summary PDF split done in ${Date.now() - splitStart}ms (${(summaryBuffer.length / 1024).toFixed(0)}KB)`);

  // Build receipt page batches
  const receiptBatches: { buffer: Buffer; pageOffset: number; batchIndex: number }[] = [];
  if (pageCount > SUMMARY_PAGES) {
    const receiptStartPage = SUMMARY_PAGES;
    const totalReceiptPages = pageCount - SUMMARY_PAGES;
    const numBatches = Math.ceil(totalReceiptPages / RECEIPT_BATCH_SIZE);

    console.log(`[expense-parallel] Splitting ${totalReceiptPages} receipt pages into ${numBatches} batches of ~${RECEIPT_BATCH_SIZE} pages...`);
    const batchSplitStart = Date.now();
    for (let i = 0; i < numBatches; i++) {
      const batchStart = receiptStartPage + i * RECEIPT_BATCH_SIZE;
      const batchEnd = Math.min(batchStart + RECEIPT_BATCH_SIZE, pageCount);
      const batchBuffer = await splitPdfRange(buffer, batchStart, batchEnd);
      receiptBatches.push({ buffer: batchBuffer, pageOffset: batchStart + 1, batchIndex: i });
      console.log(`[expense-parallel]   Batch ${i}: pages ${batchStart + 1}-${batchEnd} (${(batchBuffer.length / 1024).toFixed(0)}KB)`);
    }
    console.log(`[expense-parallel] All batch splits done in ${Date.now() - batchSplitStart}ms`);
  }

  // Phase 1: Header + receipt batches in parallel
  const MAX_CONCURRENT = 5;
  const totalCalls = 1 + receiptBatches.length;
  console.log(`[expense-parallel] Phase 1: Launching ${totalCalls} API calls (1 header + ${receiptBatches.length} receipt batches, max ${MAX_CONCURRENT} concurrent)...`);

  const headerPromise = retryWithBackoff(
    () => extractExpenseHeader(summaryBuffer, config),
    { maxRetries: 2, initialDelayMs: 2000 },
  );

  const receiptPromises: Promise<ExpenseReceiptBatchResult>[] = [];
  for (let i = 0; i < receiptBatches.length; i++) {
    const batch = receiptBatches[i];
    const staggerMs = (i % MAX_CONCURRENT) * 300;
    receiptPromises.push(
      new Promise<ExpenseReceiptBatchResult>((resolve) => setTimeout(resolve, staggerMs)).then(() =>
        retryWithBackoff(
          () => extractExpenseReceipts(batch.buffer, batch.batchIndex, batch.pageOffset, config),
          { maxRetries: 1, initialDelayMs: 1000 },
        ),
      ),
    );
    if ((i + 1) % MAX_CONCURRENT === 0 && i + 1 < receiptBatches.length) {
      console.log(`[expense-parallel] Waiting for wave ${Math.floor(i / MAX_CONCURRENT) + 1} to have room...`);
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  const [headerSettled, ...receiptSettled] = await Promise.allSettled([headerPromise, ...receiptPromises]);

  if (headerSettled.status === 'rejected') {
    console.error('[expense-parallel] FATAL: Header extraction failed:', headerSettled.reason);
    throw new Error(`Expense report header extraction failed: ${headerSettled.reason}`);
  }
  const headerResult = headerSettled.value;

  const phase1Elapsed = Date.now() - startTime;
  console.log(`[expense-parallel] Phase 1 complete in ${(phase1Elapsed / 1000).toFixed(1)}s`);
  console.log(`[expense-parallel]   Header: ${headerResult.expenseLineItems.length} line items, report total: ${headerResult.reportTotal}`);

  // Collect receipts
  const allReceipts: ReceiptExtraction[] = [];
  let failedBatches = 0;
  for (let i = 0; i < receiptSettled.length; i++) {
    const settled = receiptSettled[i];
    if (settled.status === 'fulfilled') {
      allReceipts.push(...settled.value.receipts);
    } else {
      failedBatches++;
      console.warn(`[expense-parallel]   Receipt batch ${i}: FAILED — ${settled.reason}`);
    }
  }

  if (failedBatches > 0) {
    console.warn(`[expense-parallel]   ${failedBatches}/${receiptBatches.length} receipt batches failed`);
  }
  console.log(`[expense-parallel]   Total receipts extracted: ${allReceipts.length}`);

  // Phase 2: Text-only audit matching
  console.log(`[expense-parallel] Phase 2: Text-only audit matching...`);
  let auditResults: AuditLineResult[] = [];
  let auditSummary: AuditSummary;

  try {
    const auditData = await retryWithBackoff(
      () => extractExpenseAudit(headerResult.expenseLineItems, allReceipts, config),
      { maxRetries: 2, initialDelayMs: 1000 },
    );
    auditResults = auditData.auditResults;
    auditSummary = auditData.auditSummary;
  } catch (auditError) {
    console.warn('[expense-parallel] Audit matching failed, returning data without audit:', auditError);
    auditSummary = {
      totalLineItems: headerResult.expenseLineItems.length,
      matched: 0,
      amountMismatches: 0,
      missingReceipts: headerResult.expenseLineItems.length,
      unmatchedReceipts: allReceipts.length,
      reportTotal: headerResult.reportTotal || '0',
      receiptTotal: '0',
      isClean: false,
    };
  }

  const totalElapsed = Date.now() - startTime;
  console.log(`[expense-parallel] ========================================`);
  console.log(`[expense-parallel] DONE in ${(totalElapsed / 1000).toFixed(1)}s (${pageCount} pages)`);
  console.log(`[expense-parallel]   ${headerResult.expenseLineItems.length} line items, ${allReceipts.length} receipts`);
  console.log(`[expense-parallel]   Audit: ${auditSummary.matched} matched, ${auditSummary.amountMismatches} mismatches, ${auditSummary.missingReceipts} missing`);
  console.log(`[expense-parallel] ========================================`);

  const data: ExpenseReportExtraction = {
    employeeName: headerResult.employeeName || '',
    reportName: headerResult.reportName || '',
    reportId: headerResult.reportId || '',
    reportTotal: headerResult.reportTotal || '',
    submissionDate: headerResult.submissionDate || '',
    approvalStatus: headerResult.approvalStatus || '',
    approverName: headerResult.approverName || '',
    department: headerResult.department || '',
    expenseLineItems: headerResult.expenseLineItems,
    receipts: allReceipts,
    auditResults,
    auditSummary,
  };

  return {
    documentType: 'expense-report',
    data: data as unknown as ExtractionResult,
    citations: null,
    transactionCitations: null,
    limitedPartnerCitations: null,
    citationsFallbackNeeded: false,
  };
}

// ─── Expense Report Extractor Strategy ──────────────────────────────────────

export const expenseReportExtractor: ExtractorStrategy = {
  type: 'expense-report',

  detection: {
    filenamePatterns: [/expense[\s_-]?report|concur/i],
    textAnchors: [
      'expense report', 'report total', 'employee name', 'receipt',
      'reimbursement', 'concur', 'expense type', 'vendor',
    ],
    minAnchorHits: 2,
    priority: 25, // High — unique document type
  },

  async extract(input, _promptOverride, config) {
    // Expense reports require the raw PDF buffer for vision-based receipt extraction.
    // They can only be called with the buffer form, not text.
    if (input.kind === 'text') {
      throw new Error('Expense reports require PDF input (vision path). Text extraction is not supported.');
    }

    // The input blocks should contain a single document block with the full PDF.
    // We need to reconstruct the buffer from the base64 content.
    const docBlock = input.blocks.find(b => b.type === 'document');
    if (!docBlock || !('base64' in docBlock)) {
      throw new Error('Expense report extraction requires a PDF document block.');
    }
    const buffer = Buffer.from((docBlock as { base64: string }).base64, 'base64');

    return extractExpenseReportParallel(buffer, config);
  },

  async extractCitations(_input, _data, _promptOverride, _config) {
    // Expense reports don't use the standard citation pipeline
    return { citations: null, transactionCitations: null, limitedPartnerCitations: null };
  },
};

// Re-export for direct use by API routes that pass buffers
export { extractExpenseReportParallel, getPdfPageCount, splitPdfRange };
