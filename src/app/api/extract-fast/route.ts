import { NextRequest, NextResponse } from 'next/server';
import { extractPdfText } from '@/lib/parsers/pdf-text';
import { parseDocx } from '@/lib/parsers/docx';
import { parseXlsx } from '@/lib/parsers/xlsx';
import { extractDeterministic, classifyDocumentDeterministic } from '@/lib/extraction/deterministic';
import { assessTextQuality } from '@/lib/extraction/text-quality';
import { validateExtraction } from '@/lib/extraction/validate';
import { DocumentType } from '@/lib/types/documents';
import { getCacheKey, getCachedResult, setCachedResult } from '@/lib/extraction/cache';
import { detectDocumentTypeHint } from '@/lib/extraction/detect-type';

const IMAGE_TYPES = new Set([
  'image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif',
]);

/**
 * Phase 1: Fast deterministic extraction endpoint.
 * No AI calls — regex/anchor extraction only.
 * Target response time: < 500ms
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'File is required' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = file.name.toLowerCase();
    const mimeType = file.type;

    // Check cache first
    const cacheKey = getCacheKey(buffer);
    const cached = getCachedResult(cacheKey);
    if (cached) {
      return NextResponse.json({
        success: true,
        ...(cached as object),
        cached: true,
        elapsed: Date.now() - startTime,
      });
    }

    // Images can't be deterministically extracted — skip to AI
    if (IMAGE_TYPES.has(mimeType)) {
      const result = {
        phase: 1,
        documentType: null,
        data: null,
        needsAI: true,
        reason: 'image-document',
      };
      return NextResponse.json({ success: true, ...result, elapsed: Date.now() - startTime });
    }

    // Step 1: Extract text from document
    let text = '';
    let pageCount = 1;
    let hasText = true;

    if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) {
      const pdfResult = await extractPdfText(buffer);
      text = pdfResult.text;
      pageCount = pdfResult.pageCount;
      hasText = pdfResult.hasText;

      if (!hasText) {
        const result = {
          phase: 1,
          documentType: null,
          data: null,
          needsAI: true,
          reason: 'scanned-pdf',
          pageCount,
        };
        return NextResponse.json({ success: true, ...result, elapsed: Date.now() - startTime });
      }
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      fileName.endsWith('.docx')
    ) {
      text = await parseDocx(buffer);
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      fileName.endsWith('.xlsx') ||
      fileName.endsWith('.xls')
    ) {
      text = parseXlsx(buffer);
    } else {
      return NextResponse.json(
        { success: false, error: `Unsupported file type: ${mimeType || fileName}` },
        { status: 400 }
      );
    }

    // Step 2: Classify deterministically
    const filenameHint = detectDocumentTypeHint(file.name);
    const textClassification = classifyDocumentDeterministic(text);
    // Smart merge: if filename says UPA but text classifier says LPA, trust the text.
    // Many LPA documents include "Unit Purchase Agreement" in their filename as a
    // subsidiary exhibit, but the document body is a full LPA with 96+ fields.
    let documentType: DocumentType | null;
    if (filenameHint === 'unit-purchase-agreement' && textClassification === 'lpa') {
      console.log('Classification override: filename="unit-purchase-agreement", text signals="lpa". Using "lpa".');
      documentType = 'lpa';
    } else {
      documentType = filenameHint || textClassification;
    }

    if (!documentType) {
      const result = {
        phase: 1,
        documentType: null,
        data: null,
        needsAI: true,
        reason: 'unclassified',
        rawText: text,
        pageCount,
      };
      return NextResponse.json({ success: true, ...result, elapsed: Date.now() - startTime });
    }

    // Expense reports: Phase 1 can detect type but receipts need vision path.
    // Return the type classification early so Phase 2 knows to use vision.
    if (documentType === 'expense-report') {
      const result = {
        phase: 1,
        documentType,
        data: null,
        needsAI: true,
        reason: 'expense-report-vision-required',
        rawText: text,
        pageCount,
      };
      return NextResponse.json({ success: true, ...result, elapsed: Date.now() - startTime });
    }

    // K-1 forms: try deterministic extraction if text quality is good.
    // Scanned K-1s have destroyed layout, but electronically generated K-1s
    // produce clean text where our 22 field patterns work well.
    if (documentType === 'schedule-k1') {
      const k1Quality = assessTextQuality(text, 'schedule-k1', pageCount);
      if (k1Quality.recommendation !== 'deterministic') {
        const result = {
          phase: 1,
          documentType,
          data: null,
          needsAI: true,
          reason: 'k1-vision-required',
          rawText: k1Quality.recommendation === 'ocr-fallback' ? undefined : text,
          pageCount,
        };
        return NextResponse.json({ success: true, ...result, elapsed: Date.now() - startTime });
      }
      // Good quality text — fall through to deterministic extraction below
    }

    // Step 3: Assess text quality
    const quality = assessTextQuality(text, documentType, pageCount);

    // Step 4: Extract fields deterministically
    const detResult = extractDeterministic(text, documentType);
    const fieldCount = Object.keys(detResult.fields).length;

    // Step 5: Validate
    const validation = validateExtraction(detResult.fields, documentType);

    const result = {
      phase: 1,
      documentType,
      data: fieldCount > 0 ? detResult.fields : null,
      evidence: Object.keys(detResult.evidence).length > 0 ? detResult.evidence : null,
      textQuality: quality.recommendation,
      validationIssues: validation.issues.length > 0 ? validation.issues : null,
      fieldCount,
      needsAI: true,
      rawText: text,
      pageCount,
    };

    // Cache the Phase 1 result
    setCachedResult(cacheKey, result);

    const elapsed = Date.now() - startTime;
    console.log(`Phase 1 extraction: ${documentType}, ${fieldCount} fields, ${elapsed}ms`);

    return NextResponse.json({ success: true, ...result, elapsed });
  } catch (error) {
    console.error('Phase 1 extraction error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error during fast extraction';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
