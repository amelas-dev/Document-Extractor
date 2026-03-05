import { NextRequest, NextResponse } from 'next/server';
import { ProviderAPIError, DEFAULT_MODELS } from '@/lib/ai/provider-types';
import type { AIProvider, ProviderConfig } from '@/lib/ai/provider-types';
import {
  extractCitationsFromImage,
  extractCitationsFromText,
  extractCitationsFromLargePdf,
} from '@/lib/ai/extract';
import { parseDocx } from '@/lib/parsers/docx';
import { parseXlsx } from '@/lib/parsers/xlsx';
import { extractPdfText } from '@/lib/parsers/pdf-text';
import { DefinitionLibraryPayload } from '@/lib/types/definitions';
import { buildCitationSystemPrompt, buildCitationUserPrompt, resolveAliasesInCitations } from '@/lib/ai/prompt-builder';

const IMAGE_TYPES: Record<string, 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'> = {
  'image/png': 'image/png',
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/webp': 'image/webp',
  'image/gif': 'image/gif',
};

function parseCitationDefinitions(
  raw: FormDataEntryValue | null,
  documentType: string,
  data: Record<string, unknown>
): { payload: DefinitionLibraryPayload; promptOverride: { system: string; user: string } } | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const payload = JSON.parse(raw) as DefinitionLibraryPayload;
    if (!payload.documentTypes || typeof payload.documentTypes !== 'object') return null;
    return {
      payload,
      promptOverride: {
        system: buildCitationSystemPrompt(),
        user: buildCitationUserPrompt(documentType, data),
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
    const documentType = formData.get('documentType') as string | null;
    const dataRaw = formData.get('data') as string | null;

    if (!file || !documentType || !dataRaw) {
      return NextResponse.json(
        { success: false, error: 'File, documentType, and data are required' },
        { status: 400 }
      );
    }

    // Parse AI provider config from client settings
    const providerConfig = parseProviderConfig(formData);

    let data: Record<string, unknown>;
    try {
      data = JSON.parse(dataRaw);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid data JSON' },
        { status: 400 }
      );
    }

    // Fields that already have deterministic citations — skip them in the LLM citation call
    const skipFieldsRaw = formData.get('skipFields') as string | null;
    let skipFields: string[] = [];
    if (skipFieldsRaw) {
      try {
        skipFields = JSON.parse(skipFieldsRaw);
      } catch { /* ignore */ }
    }

    // Remove skip fields from data so the LLM doesn't waste tokens citing them
    const dataForCitation = { ...data };
    for (const key of skipFields) {
      delete dataForCitation[key];
    }

    const definitionsRaw = formData.get('definitions');
    const definitions = parseCitationDefinitions(definitionsRaw, documentType, dataForCitation);
    const promptOverride = definitions?.promptOverride;

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type;
    const fileName = file.name.toLowerCase();

    let result;

    if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) {
      // K-1 forms must always go through vision/document path — the IRS form layout
      // (boxes, grids, checkboxes) is destroyed by text extraction, producing garbage.
      const isK1 = documentType === 'schedule-k1';

      if (isK1) {
        result = await extractCitationsFromLargePdf(buffer, documentType, dataForCitation, promptOverride, providerConfig);
      } else {
        // Text-first pipeline: use extracted text when available for faster citation extraction.
        // Falls back to binary PDF only for scanned documents without selectable text.
        let rawText = (formData.get('rawText') as string | null) || undefined;
        if (!rawText) {
          const { text, hasText } = await extractPdfText(buffer);
          if (hasText) {
            rawText = text;
          }
        }

        if (rawText) {
          result = await extractCitationsFromText(rawText, documentType, dataForCitation, promptOverride, providerConfig);
        } else {
          result = await extractCitationsFromLargePdf(buffer, documentType, dataForCitation, promptOverride, providerConfig);
        }
      }
    } else if (IMAGE_TYPES[mimeType]) {
      const base64 = buffer.toString('base64');
      result = await extractCitationsFromImage(
        base64, IMAGE_TYPES[mimeType], documentType, dataForCitation, promptOverride, providerConfig
      );
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      fileName.endsWith('.docx')
    ) {
      const rawText = await parseDocx(buffer);
      result = await extractCitationsFromText(rawText, documentType, dataForCitation, promptOverride, providerConfig);
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      fileName.endsWith('.xlsx') ||
      fileName.endsWith('.xls')
    ) {
      const rawText = parseXlsx(buffer);
      result = await extractCitationsFromText(rawText, documentType, dataForCitation, promptOverride, providerConfig);
    } else {
      return NextResponse.json(
        { success: false, error: `Unsupported file type: ${mimeType || fileName}` },
        { status: 400 }
      );
    }

    // Resolve aliases in citations if definitions were provided
    let resolvedCitations = result.citations;
    if (definitions?.payload && resolvedCitations) {
      resolvedCitations = resolveAliasesInCitations(
        resolvedCitations, documentType, definitions.payload
      );
    }

    return NextResponse.json({
      success: true,
      citations: resolvedCitations,
      transactionCitations: result.transactionCitations,
      limitedPartnerCitations: result.limitedPartnerCitations,
    });
  } catch (error) {
    if (error instanceof ProviderAPIError && error.status === 429) {
      const retryAfter = error.headers instanceof Headers ? error.headers.get('retry-after') : null;
      console.warn('Citation extraction rate limited, retry-after:', retryAfter);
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
      console.warn('Citation API budget exceeded, reset:', resetDate || 'unknown');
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
      console.warn('Citation API overloaded, treating as retryable, retry-after:', retryAfter || 30);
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

    console.error('Citation extraction error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error during citation extraction';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
