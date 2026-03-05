/**
 * Generic extractor for "simple" financial documents that use the
 * deterministic-first + AI gap-fill pipeline:
 *   bank-statement, loan-statement, agreement, valuation, unit-purchase-agreement
 *
 * Flow:
 * 1. Run regex/anchor deterministic extraction
 * 2. Identify missing / low-confidence fields
 * 3. Call LLM with gap-fill prompt for remaining fields
 * 4. Merge using confidence-based rules
 * 5. Validate merged result
 */

import type { DocumentType, CitationMap, TransactionCitations, DOCUMENT_FIELDS as DocFields, ValidationIssue, ExtractionResult } from '../../types/documents';
import { DOCUMENT_FIELDS } from '../../types/documents';
import { extractDeterministic } from '../../extraction/deterministic';
import { assessTextQuality } from '../../extraction/text-quality';
import { validateExtraction } from '../../extraction/validate';
import { getUnifiedPrompt, getTypedExtractionPrompt, getCitationPrompt, getGapFillPrompt, getClassificationPrompt } from '../prompts';
import { rateLimitedCall } from '../token-budget';
import type { ProviderConfig } from '../provider-types';
import { extractJsonStr, extractCitationJsonStr, safeParseJson, safeParseCitations } from '../utils/json-repair';
import { retryWithBackoff } from '../utils/retry';
import { buildMessageContent, type ContentInput } from '../utils/content';
import { buildGapFillTool } from '../utils/tool-schemas';
import type { ExtractorStrategy, UnifiedExtractionResult, CitationResult, PromptOverride, DetectionSignals } from './types';

// ─── Valid doc types handled by the generic extractor ───────────────────────

const GENERIC_TYPES = new Set<DocumentType>([
  'bank-statement', 'loan-statement', 'agreement', 'valuation', 'unit-purchase-agreement',
]);

/** Document types eligible for deterministic extraction + validation */
const DETERMINISTIC_TYPES = new Set<string>([
  'bank-statement', 'loan-statement', 'schedule-k1',
  'agreement', 'valuation', 'promissory-note', 'unit-purchase-agreement', 'lpa',
]);

const VALID_DOC_TYPES = new Set<string>([
  'lpa', 'agreement', 'bank-statement', 'valuation',
  'loan-statement', 'promissory-note', 'unit-purchase-agreement', 'schedule-k1',
  'expense-report',
]);

// ─── Post-extraction validation ─────────────────────────────────────────────

export function applyPostExtractionValidation(result: UnifiedExtractionResult): UnifiedExtractionResult {
  if (DETERMINISTIC_TYPES.has(result.documentType)) {
    const dataRecord = result.data as unknown as Record<string, unknown>;
    const validation = validateExtraction(dataRecord, result.documentType);
    return {
      ...result,
      validationIssues: validation.issues.length > 0 ? validation.issues : undefined,
    };
  }
  return result;
}

// ─── Classification (lightweight AI-based) ──────────────────────────────────

export async function classifyDocumentText(
  textContent: string,
  config: ProviderConfig,
): Promise<DocumentType | null> {
  const { system, user } = getClassificationPrompt();
  const preview = textContent.length > 2000 ? textContent.substring(0, 2000) + '\n...[truncated]' : textContent;

  try {
    const response = await rateLimitedCall({
      model: config.model,
      max_tokens: 256,
      system,
      messages: [{ role: 'user', content: `${user}\n\n--- DOCUMENT CONTENT ---\n${preview}` }],
    }, config, 'create');

    const text = response.text;
    let parsed: { documentType?: string };
    try {
      const jsonStr = extractJsonStr(text);
      parsed = JSON.parse(jsonStr);
    } catch {
      console.warn('Text classification returned malformed JSON, falling back to unified prompt');
      return null;
    }

    if (parsed.documentType && VALID_DOC_TYPES.has(parsed.documentType)) {
      return parsed.documentType as DocumentType;
    }
    return null;
  } catch (error) {
    console.warn('Text classification API call failed, falling back to unified prompt:', error);
    return null;
  }
}

export async function classifyDocumentVision(
  content: import('../provider-types').AIContentBlock[],
  config: ProviderConfig,
): Promise<DocumentType | null> {
  const { system, user } = getClassificationPrompt();

  try {
    const response = await rateLimitedCall({
      model: config.model,
      max_tokens: 256,
      system,
      messages: [{ role: 'user', content: [...content, { type: 'text' as const, text: user }] }],
    }, config, 'create');

    const text = response.text;
    let parsed: { documentType?: string };
    try {
      const jsonStr = extractJsonStr(text);
      parsed = JSON.parse(jsonStr);
    } catch {
      console.warn('Classification returned malformed JSON, falling back to unified prompt');
      return null;
    }

    if (parsed.documentType && VALID_DOC_TYPES.has(parsed.documentType)) {
      return parsed.documentType as DocumentType;
    }
    return null;
  } catch (error) {
    console.warn('Classification API call failed, falling back to unified prompt:', error);
    return null;
  }
}

// ─── Single-pass AI extraction (for any doc type) ───────────────────────────

export async function extractSinglePass(
  input: ContentInput,
  promptOverride: PromptOverride | undefined,
  documentTypeHint: string | undefined,
  config: ProviderConfig,
): Promise<UnifiedExtractionResult> {
  let prompts: { system: string; user: string };
  if (promptOverride) {
    prompts = promptOverride;
  } else if (documentTypeHint && VALID_DOC_TYPES.has(documentTypeHint)) {
    prompts = getTypedExtractionPrompt(documentTypeHint);
  } else {
    prompts = getUnifiedPrompt();
  }

  const messageContent = buildMessageContent(input, prompts.user);

  const response = await rateLimitedCall({
    model: config.model,
    max_tokens: 64000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'high' },
    system: prompts.system,
    cache_control_on_system: true,
    messages: [{ role: 'user', content: messageContent }],
  }, config, 'stream');

  const text = response.text;

  if (response.stopReason === 'refusal') {
    throw new Error('The model refused to process this document.');
  }
  if ((response.stopReason as string) === 'model_context_window_exceeded') {
    throw new Error('Document exceeds the model context window. Try a smaller document or enable PDF chunking.');
  }

  if (response.stopReason === 'max_tokens') {
    console.warn('Unified response truncated at 64000 tokens. Attempting recovery...');
    const jsonStr = extractJsonStr(text);
    const parsed = safeParseJson<{ documentType?: string; data?: unknown }>(jsonStr, 'truncated unified');
    if (parsed?.documentType && parsed?.data) {
      const { citations, transactionCitations, limitedPartnerCitations } = safeParseCitations(text);
      return {
        documentType: parsed.documentType as DocumentType,
        data: parsed.data as ExtractionResult,
        citations,
        transactionCitations,
        limitedPartnerCitations,
        citationsFallbackNeeded: !citations,
      };
    }
    throw new Error('Unified extraction response was truncated and could not be repaired.');
  }

  const parsed = parseJsonFromResponse(text);
  return {
    documentType: parsed.documentType,
    data: parsed.data,
    citations: parsed.citations || null,
    transactionCitations: parsed.transactionCitations || null,
    limitedPartnerCitations: parsed.limitedPartnerCitations || null,
    citationsFallbackNeeded: parsed.citationsFallbackNeeded || false,
  };
}

// ─── Deterministic + Gap-fill pipeline ──────────────────────────────────────

async function extractWithDeterministicLayer(
  textContent: string,
  documentType: DocumentType,
  config: ProviderConfig,
): Promise<UnifiedExtractionResult> {
  const startTime = Date.now();

  // Step 1: Deterministic extraction
  const detResult = extractDeterministic(textContent, documentType);
  const detFieldCount = Object.keys(detResult.fields).length;
  console.log(`Deterministic extraction found ${detFieldCount} fields for ${documentType} in ${Date.now() - startTime}ms`);

  // Step 2: Identify missing fields
  const allFields = DOCUMENT_FIELDS[documentType] || [];
  const highConfidenceFields: Record<string, string> = {};
  const lowConfidenceFields: string[] = [];

  for (const [key, value] of Object.entries(detResult.fields)) {
    const evidence = detResult.evidence[key];
    if (evidence && evidence.confidence >= 0.85) {
      highConfidenceFields[key] = value;
    } else {
      lowConfidenceFields.push(key);
    }
  }

  const missingFields = allFields.filter(
    (key) => !(key in detResult.fields) || lowConfidenceFields.includes(key)
  );

  // Step 3: Call LLM for gap-fill
  let llmData: Record<string, unknown> = {};
  let llmCitations: CitationMap | null = null;
  let llmTransactionCitations: TransactionCitations[] | null = null;
  let jsonRepairApplied = false;

  if (missingFields.length > 0 || allFields.includes('transactions')) {
    const altHints: Record<string, Array<{ value: string; score: number }>> = {};
    for (const key of missingFields) {
      const alts = detResult.alternatives[key];
      if (alts && alts.length > 0) {
        altHints[key] = alts.slice(0, 3).map(a => ({ value: a.value, score: Math.round(a.score) }));
      }
    }
    const gapPrompt = getGapFillPrompt(documentType, detResult.fields, allFields, Object.keys(altHints).length > 0 ? altHints : undefined);

    // Build tool schema for structured output (Anthropic tool_use)
    const hasTransactions = allFields.includes('transactions');
    const toolFieldKeys = missingFields.filter(f => f !== 'transactions');
    const useToolOutput = config.provider === 'anthropic' && toolFieldKeys.length > 0 && !hasTransactions;

    try {
      const gapMaxTokens = Math.min(Math.max(missingFields.length * 200, 4096), 32768);

      const requestParams: import('../provider-types').AIRequestParams = {
        model: config.model,
        max_tokens: gapMaxTokens,
        thinking: { type: 'disabled' },
        output_config: { effort: 'low' },
        system: gapPrompt.system,
        cache_control_on_system: true,
        messages: [{ role: 'user', content: `${gapPrompt.user}\n\n--- DOCUMENT CONTENT ---\n${textContent}` }],
      };

      // Use tool_use for structured output when possible (non-transaction fields only)
      if (useToolOutput) {
        const { tool, toolChoice } = buildGapFillTool(toolFieldKeys, documentType);
        requestParams.tools = [tool];
        requestParams.tool_choice = toolChoice;
      }

      const response = await rateLimitedCall(requestParams, config, 'stream');

      // Tool_use path: structured JSON guaranteed valid
      if (useToolOutput && response.toolInput) {
        const toolData = response.toolInput as { data?: Record<string, unknown> };
        llmData = toolData.data || {};
        // No citations from tool output (citations handled separately)
      } else {
        // Text path: parse JSON from fenced block (fallback or OpenAI)
        const responseText = response.text;
        const jsonStr = extractJsonStr(responseText);

        const parsed = safeParseJson<{
          documentType?: string;
          data?: Record<string, unknown>;
          _citations?: CitationMap;
          _transactionCitations?: TransactionCitations[];
        }>(jsonStr, 'gap-fill');

        if (!parsed) {
          console.warn('Gap-fill JSON parse failed completely; falling back to deterministic-only results.');
        } else {
          try { JSON.parse(jsonStr); } catch { jsonRepairApplied = true; }
          llmData = parsed.data || {};
          llmCitations = parsed._citations || null;
          llmTransactionCitations = parsed._transactionCitations || null;
        }
      }
    } catch (error) {
      console.warn('Gap-fill LLM call failed, using deterministic results only:', error);
    }
  }

  // Step 4: Merge — confidence-based rules
  const mergedData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(llmData)) {
    mergedData[key] = value;
  }
  for (const [key, value] of Object.entries(highConfidenceFields)) {
    mergedData[key] = value;
  }
  for (const key of lowConfidenceFields) {
    if (llmData[key] && llmData[key] !== 'N/A') {
      mergedData[key] = llmData[key];
    } else if (detResult.fields[key]) {
      mergedData[key] = detResult.fields[key];
    }
  }

  // Step 5: Build citations from deterministic evidence
  const deterministicCitations: CitationMap = {};
  const deterministicCitationFields: string[] = [];

  for (const [key, evidence] of Object.entries(detResult.evidence)) {
    if (evidence.confidence >= 0.85) {
      deterministicCitations[key] = {
        sourceText: evidence.sourceText,
        sourcePage: evidence.sourcePage,
      };
      deterministicCitationFields.push(key);
    }
  }

  const mergedCitations: CitationMap = { ...deterministicCitations };
  if (llmCitations) {
    for (const [key, citation] of Object.entries(llmCitations)) {
      if (!mergedCitations[key]) {
        mergedCitations[key] = citation;
      }
    }
  }

  // Step 6: Validate
  const validation = validateExtraction(mergedData, documentType);

  // Post-validation merge adjustment
  for (const issue of validation.issues) {
    if (issue.severity === 'error' && highConfidenceFields[issue.field]) {
      const llmValue = llmData[issue.field];
      const llmCitation = llmCitations?.[issue.field];
      if (llmValue && llmValue !== 'N/A' && llmCitation) {
        mergedData[issue.field] = llmValue;
        mergedCitations[issue.field] = llmCitation;
        const idx = deterministicCitationFields.indexOf(issue.field);
        if (idx !== -1) deterministicCitationFields.splice(idx, 1);
      }
    }
  }

  const finalValidation = validateExtraction(mergedData, documentType);

  const elapsed = Date.now() - startTime;
  console.log(`Deterministic+LLM extraction completed in ${elapsed}ms (${detFieldCount} det fields, ${Object.keys(llmData).length} LLM fields, ${finalValidation.issues.length} issues)`);

  return {
    documentType,
    data: mergedData as unknown as ExtractionResult,
    citations: Object.keys(mergedCitations).length > 0 ? mergedCitations : null,
    transactionCitations: llmTransactionCitations,
    limitedPartnerCitations: null,
    citationsFallbackNeeded: deterministicCitationFields.length < allFields.length,
    validationIssues: finalValidation.issues.length > 0 ? finalValidation.issues : undefined,
    deterministicEvidence: Object.keys(detResult.evidence).length > 0 ? detResult.evidence : undefined,
    deterministicCitationFields: deterministicCitationFields.length > 0 ? deterministicCitationFields : undefined,
    jsonRepairApplied,
  };
}

// ─── Citation extraction for standard doc types ─────────────────────────────

async function extractCitationsStandard(
  input: ContentInput,
  documentType: string,
  data: Record<string, unknown>,
  promptOverride: PromptOverride | undefined,
  config: ProviderConfig,
): Promise<CitationResult> {
  const citationPrompt = promptOverride
    ? { system: promptOverride.system, user: promptOverride.user }
    : getCitationPrompt(documentType, data);

  const messageContent = buildMessageContent(input, citationPrompt.user);

  const response = await rateLimitedCall({
    model: config.model,
    max_tokens: 65536,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'medium' },
    system: citationPrompt.system,
    cache_control_on_system: input.kind === 'blocks',
    messages: [{ role: 'user', content: messageContent }],
  }, config, 'stream');

  const text = response.text;

  if (response.stopReason === 'refusal') {
    throw new Error('The model refused to process this document.');
  }
  if ((response.stopReason as string) === 'model_context_window_exceeded') {
    throw new Error('Document exceeds the model context window.');
  }

  if (response.stopReason === 'max_tokens') {
    console.warn('Citation response truncated at 65536 tokens. Attempting repair...');
    const start = text.indexOf('{');
    if (start !== -1) {
      const partialJson = text.substring(start);
      const parsed = safeParseJson<{
        _citations?: CitationMap;
        _transactionCitations?: TransactionCitations[];
        _limitedPartnerCitations?: import('../../types/documents').LimitedPartnerCitations[];
      }>(partialJson, 'truncated citation');
      if (parsed) {
        return {
          citations: parsed._citations || null,
          transactionCitations: parsed._transactionCitations || null,
          limitedPartnerCitations: parsed._limitedPartnerCitations || null,
        };
      }
    }
    throw new Error('Citation extraction response was truncated and could not be repaired.');
  }

  return parseCitationResponse(text);
}

// ─── Internal JSON parsing helpers ──────────────────────────────────────────

import type { ClassifiedExtraction } from './types';

function parseJsonFromResponse(text: string): ClassifiedExtraction {
  const jsonStr = extractJsonStr(text);

  const dataParsed = safeParseJson<{
    documentType?: string;
    data?: unknown;
    _citations?: CitationMap;
    _transactionCitations?: TransactionCitations[];
    _limitedPartnerCitations?: import('../../types/documents').LimitedPartnerCitations[];
  }>(jsonStr, 'extraction response');
  if (!dataParsed) {
    throw new Error(`Failed to parse extraction response (${jsonStr.length} chars)`);
  }

  if (!dataParsed?.documentType || !dataParsed?.data) {
    throw new Error('Response missing documentType or data fields');
  }

  if (dataParsed._citations) {
    return {
      documentType: dataParsed.documentType as DocumentType,
      data: dataParsed.data as ExtractionResult,
      citations: dataParsed._citations || null,
      transactionCitations: dataParsed._transactionCitations || null,
      limitedPartnerCitations: dataParsed._limitedPartnerCitations || null,
    };
  }

  const { citations, transactionCitations, limitedPartnerCitations } = safeParseCitations(text);

  return {
    documentType: dataParsed.documentType as DocumentType,
    data: dataParsed.data as ExtractionResult,
    citations,
    transactionCitations,
    limitedPartnerCitations,
    citationsFallbackNeeded: !citations,
  };
}

function parseCitationResponse(text: string): CitationResult {
  const citJsonStr = extractCitationJsonStr(text);
  const jsonStr = citJsonStr || extractJsonStr(text);

  const parsed = safeParseJson<{
    _citations?: CitationMap;
    _transactionCitations?: TransactionCitations[];
    _limitedPartnerCitations?: import('../../types/documents').LimitedPartnerCitations[];
  }>(jsonStr, 'citation response');
  if (!parsed) {
    throw new Error(`Failed to parse citation response (${jsonStr.length} chars)`);
  }
  return {
    citations: parsed._citations || null,
    transactionCitations: parsed._transactionCitations || null,
    limitedPartnerCitations: parsed._limitedPartnerCitations || null,
  };
}

// Re-export for use by other extractors
export { parseJsonFromResponse, parseCitationResponse, extractWithDeterministicLayer, extractCitationsStandard };

// ─── Factory: create a GenericExtractor for a specific document type ────────

export function createGenericExtractor(
  docType: DocumentType,
  detection: DetectionSignals,
): ExtractorStrategy {
  return {
    type: docType,
    detection,

    async extract(input, promptOverride, config) {
      // Deterministic-first path for text input
      if (!promptOverride && input.kind === 'text') {
        const textContent = input.text;
        const pageMarkers = textContent.match(/--- Page \d+ ---/g);
        const pageCount = pageMarkers ? pageMarkers.length : Math.max(1, Math.ceil(textContent.length / 3000));

        const quality = assessTextQuality(textContent, docType, pageCount);
        console.log(`Text quality for ${docType}: ${quality.recommendation} (chars/page: ${Math.round(quality.charsPerPage)}, printable: ${(quality.printableRatio * 100).toFixed(0)}%, anchors: ${quality.anchorHitCount})`);

        if (quality.recommendation === 'deterministic') {
          try {
            return await extractWithDeterministicLayer(textContent, docType, config);
          } catch (error) {
            console.warn('Deterministic layer failed, falling back to LLM-only:', error);
          }
        }
      }

      // Fall through to single-pass AI extraction
      try {
        const result = await extractSinglePass(input, promptOverride, docType, config);
        return applyPostExtractionValidation(result);
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        if (msg.includes('Failed to parse extraction response')) {
          console.warn('Response had malformed JSON, retrying once...', msg);
          await new Promise((r) => setTimeout(r, 2000));
          const result = await extractSinglePass(input, promptOverride, docType, config);
          return applyPostExtractionValidation(result);
        }
        throw error;
      }
    },

    async extractCitations(input, data, promptOverride, config) {
      return extractCitationsStandard(input, docType, data, promptOverride, config);
    },
  };
}

// ─── Pre-built generic extractors ───────────────────────────────────────────

export const bankStatementExtractor = createGenericExtractor('bank-statement', {
  filenamePatterns: [/bank[\s_-]?stat/i],
  textAnchors: [
    'balance', 'deposit', 'withdrawal', 'account', 'statement',
    'opening', 'closing', 'total', 'credit', 'debit', 'transaction',
  ],
  minAnchorHits: 3,
  priority: 10,
});

export const loanStatementExtractor = createGenericExtractor('loan-statement', {
  filenamePatterns: [/loan[\s_-]?stat/i],
  textAnchors: [
    'balance', 'payment', 'principal', 'interest', 'due', 'loan',
    'maturity', 'account', 'amount', 'statement',
  ],
  minAnchorHits: 3,
  priority: 10,
});

export const agreementExtractor = createGenericExtractor('agreement', {
  filenamePatterns: [],
  textAnchors: [
    'agreement', 'principal', 'interest', 'maturity', 'lender',
    'borrower', 'investor', 'governing law', 'covenant',
  ],
  minAnchorHits: 3,
  priority: 1, // Low priority — catch-all
});

export const valuationExtractor = createGenericExtractor('valuation', {
  filenamePatterns: [/valuation/i],
  textAnchors: [
    'valuation', 'nav', 'net asset value', 'cost basis', 'irr',
    'moic', 'fair value', 'market value', 'unrealized',
  ],
  minAnchorHits: 2,
  priority: 10,
});

export const unitPurchaseExtractor = createGenericExtractor('unit-purchase-agreement', {
  filenamePatterns: [/unit[\s_-]?purchase/i],
  textAnchors: [
    'purchase', 'agreement', 'buyer', 'seller', 'unit', 'closing',
    'consideration', 'representations', 'indemnification',
  ],
  minAnchorHits: 3,
  priority: 5, // Below LPA to prevent false positives
});
