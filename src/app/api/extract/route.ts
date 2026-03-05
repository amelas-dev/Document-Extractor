import { NextRequest, NextResponse } from 'next/server';
import { ProviderAPIError, DEFAULT_MODELS } from '@/lib/ai/provider-types';
import type { AIProvider, ProviderConfig } from '@/lib/ai/provider-types';
import { extractFromImage, extractFromText, extractFromLargePdf, extractExpenseReportParallel } from '@/lib/ai/extract';
import { parseDocx } from '@/lib/parsers/docx';
import { parseXlsx } from '@/lib/parsers/xlsx';
import { extractPdfText } from '@/lib/parsers/pdf-text';
import { DefinitionLibraryPayload } from '@/lib/types/definitions';
import { buildSystemPrompt, buildUnifiedPrompt, resolveAliases, resolveAliasesInCitations } from '@/lib/ai/prompt-builder';
import { getCacheKey, getCachedResult, setCachedResult } from '@/lib/extraction/cache';

// Bump when extraction fields/logic change to invalidate stale cached results
const EXTRACTION_SCHEMA_VERSION = 2;

const IMAGE_TYPES: Record<string, 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'> = {
  'image/png': 'image/png',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/webp': 'image/webp',
  'image/gif': 'image/gif',
};

function parseDefinitionsPayload(
  raw: FormDataEntryValue | null
): { payload: DefinitionLibraryPayload; promptOverride: { system: string; user: string } } | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const payload = JSON.parse(raw) as DefinitionLibraryPayload;
    if (!payload.documentTypes || typeof payload.documentTypes !== 'object') return null;
    return {
      payload,
      promptOverride: {
        system: buildSystemPrompt(),
        user: buildUnifiedPrompt(payload),
      },
    };
  } catch {
    return null;
  }
}

function parseProviderConfig(formData: FormData): ProviderConfig {
  const provider = (formData.get('aiProvider') as AIProvider) || 'anthropic';
  const model = (formData.get('aiModel') as string) || DEFAULT_MODELS[provider];
  return { provider, model };
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'File is required' },
        { status: 400 }
      );
    }

    // Parse AI provider config from client settings
    const providerConfig = parseProviderConfig(formData);

    // Parse definitions payload (if provided by client)
    const definitionsRaw = formData.get('definitions');
    const definitions = parseDefinitionsPayload(definitionsRaw);
    const promptOverride = definitions?.promptOverride;

    // Optional document type hint from client (filename-based detection)
    const documentTypeHint = (formData.get('documentTypeHint') as string | null) || undefined;

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type;
    const fileName = file.name.toLowerCase();

    // Check Phase 2 cache (key = schema version + file hash + definitions hash)
    const fileCacheKey = getCacheKey(buffer);
    const defHash = definitionsRaw ? getCacheKey(Buffer.from(definitionsRaw as string)) : 'default';
    const phase2CacheKey = `p2:v${EXTRACTION_SCHEMA_VERSION}:${fileCacheKey}:${defHash}`;
    const cached = getCachedResult(phase2CacheKey);
    if (cached) {
      return NextResponse.json({ success: true, ...(cached as object), cached: true });
    }

    // Check if Phase 1 already provided raw text (avoids re-parsing PDF)
    const phase1RawText = (formData.get('rawText') as string | null) || undefined;

    let result;
    let rawText: string | undefined = phase1RawText;

    if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) {
      // K-1 forms must always go through vision/document path — the IRS form layout
      // (boxes, grids, checkboxes) is destroyed by text extraction, producing garbage.
      const isK1 = documentTypeHint === 'schedule-k1';
      // Expense reports must use vision path — receipt pages are images that text extraction can't read.
      // The entire PDF must be sent as a single document so the AI can match receipts to line items.
      const isExpenseReport = documentTypeHint === 'expense-report';

      if (isK1) {
        console.log('K-1 detected: using PDF vision path (bypassing text extraction)');
        result = await extractFromLargePdf(buffer, promptOverride, 'schedule-k1', providerConfig);
      } else if (isExpenseReport) {
        console.log('Expense report detected: using parallel extraction pipeline');
        result = await extractExpenseReportParallel(buffer, promptOverride, providerConfig);
      } else {
        // Text-first pipeline: extract text and use it whenever possible.
        // Text input is smaller than base64 PDF, processes faster, and avoids chunking issues on large documents.
        if (!rawText) {
          const startTime = Date.now();
          const { text, hasText } = await extractPdfText(buffer);
          console.log(`PDF text extraction took ${Date.now() - startTime}ms, hasText: ${hasText}, length: ${text.length}`);
          if (hasText) {
            rawText = text;
          }
        }

        if (rawText) {
          result = await extractFromText(rawText, promptOverride, documentTypeHint, providerConfig);
        } else {
          // Scanned PDF without selectable text — fall back to base64 PDF
          result = await extractFromLargePdf(buffer, promptOverride, documentTypeHint, providerConfig);
        }
      }
    } else if (IMAGE_TYPES[mimeType]) {
      const base64 = buffer.toString('base64');
      result = await extractFromImage(base64, IMAGE_TYPES[mimeType], promptOverride, documentTypeHint, providerConfig);
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      fileName.endsWith('.docx')
    ) {
      if (!rawText) rawText = await parseDocx(buffer);
      result = await extractFromText(rawText, promptOverride, documentTypeHint, providerConfig);
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      fileName.endsWith('.xlsx') ||
      fileName.endsWith('.xls')
    ) {
      if (!rawText) rawText = parseXlsx(buffer);
      result = await extractFromText(rawText, promptOverride, documentTypeHint, providerConfig);
    } else {
      return NextResponse.json(
        { success: false, error: `Unsupported file type: ${mimeType || fileName}` },
        { status: 400 }
      );
    }

    // Resolve aliases if definitions were provided
    let resolvedData = result.data;
    let resolvedCitations = result.citations;
    if (definitions?.payload) {
      const dataRecord = result.data as unknown as Record<string, unknown>;
      resolvedData = resolveAliases(dataRecord, result.documentType, definitions.payload) as unknown as typeof result.data;
      if (resolvedCitations) {
        resolvedCitations = resolveAliasesInCitations(resolvedCitations, result.documentType, definitions.payload);
      }
    }

    const responsePayload = {
      documentType: result.documentType,
      data: resolvedData,
      rawText,
      citations: resolvedCitations || null,
      transactionCitations: result.transactionCitations || null,
      limitedPartnerCitations: result.limitedPartnerCitations || null,
      citationsFallbackNeeded: result.citationsFallbackNeeded,
      validationIssues: result.validationIssues || [],
      deterministicEvidence: result.deterministicEvidence || null,
      deterministicCitationFields: result.deterministicCitationFields || null,
    };

    // Cache the Phase 2 result for re-uploads
    setCachedResult(phase2CacheKey, responsePayload);

    return NextResponse.json({ success: true, ...responsePayload });
  } catch (error) {
    if (error instanceof ProviderAPIError && error.status === 429) {
      const retryAfter = error.headers instanceof Headers ? error.headers.get('retry-after') : null;
      console.warn('Rate limited by AI API, retry-after:', retryAfter);
      return NextResponse.json(
        {
          success: false,
          error: 'API rate limit reached — will retry automatically',
          errorCode: 'RATE_LIMITED',
          retryAfter: Number(retryAfter) || 30,
        },
        { status: 429 }
      );
    }

    // Budget/spending limit exceeded — non-retryable, show friendly message
    const isBudgetExceeded =
      error instanceof ProviderAPIError &&
      error.status === 400 &&
      error.message?.includes('reached your specified API usage limits');
    if (isBudgetExceeded) {
      const resetMatch = error.message?.match(/regain access on (\d{4}-\d{2}-\d{2})/);
      const resetDate = resetMatch ? resetMatch[1] : null;
      console.warn('AI API budget exceeded, reset:', resetDate || 'unknown');
      return NextResponse.json(
        {
          success: false,
          error: 'Service temporarily unavailable',
          errorCode: 'BUDGET_EXCEEDED',
          resetDate,
        },
        { status: 503 }
      );
    }

    // Treat overloaded errors as retryable (same as rate limit)
    const isOverloaded =
      (error instanceof ProviderAPIError && error.status === 529) ||
      (error instanceof Error && error.message?.toLowerCase().includes('overloaded'));
    if (isOverloaded) {
      const retryAfter = error instanceof ProviderAPIError && error.headers instanceof Headers ? error.headers.get('retry-after') : null;
      console.warn('AI API overloaded, treating as retryable, retry-after:', retryAfter || 30);
      return NextResponse.json(
        {
          success: false,
          error: 'API is temporarily overloaded — will retry automatically',
          errorCode: 'RATE_LIMITED',
          retryAfter: Number(retryAfter) || 30,
        },
        { status: 429 }
      );
    }

    console.error('Extraction error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error during extraction';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
