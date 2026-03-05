/**
 * Schedule K-1 extractor.
 *
 * K-1 forms have two paths:
 * - Vision path: for scanned or IRS-layout PDFs where text extraction destroys the grid/box layout
 * - Deterministic + gap-fill: for electronically generated K-1s with clean text
 *
 * The route handler decides which path based on text quality assessment.
 * This extractor handles both via the generic single-pass extraction.
 */

import type { ExtractorStrategy, UnifiedExtractionResult, CitationResult, PromptOverride } from './types';
import type { ContentInput } from '../utils/content';
import type { ProviderConfig } from '../provider-types';
import { extractSinglePass, applyPostExtractionValidation, extractCitationsStandard } from './generic';

export const k1Extractor: ExtractorStrategy = {
  type: 'schedule-k1',

  detection: {
    filenamePatterns: [/k[\s_-]?1|schedule[\s_-]?k/i],
    textAnchors: [
      'schedule k-1', 'form 1065', 'partner', 'partnership',
      'ordinary business', 'capital account', 'ein', 'box',
      'income', 'deduction', 'credit',
    ],
    minAnchorHits: 3,
    priority: 20,
  },

  async extract(input, promptOverride, config) {
    // K-1 uses single-pass extraction (AI handles the IRS form layout).
    // For text input with clean quality, the generic deterministic layer is used
    // (handled in the route by routing to extractFromText which checks quality).
    // For vision/PDF input, we go straight to AI.
    try {
      const result = await extractSinglePass(input, promptOverride, 'schedule-k1', config);
      return applyPostExtractionValidation(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('Failed to parse extraction response')) {
        console.warn('K-1 response had malformed JSON, retrying once...', msg);
        await new Promise((r) => setTimeout(r, 2000));
        const result = await extractSinglePass(input, promptOverride, 'schedule-k1', config);
        return applyPostExtractionValidation(result);
      }
      throw error;
    }
  },

  async extractCitations(input, data, promptOverride, config) {
    return extractCitationsStandard(input, 'schedule-k1', data, promptOverride, config);
  },
};
