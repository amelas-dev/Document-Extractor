/**
 * Promissory Note extractor.
 *
 * Uses parallel extraction: 4 field groups = 4 concurrent API calls.
 * 89 fields is too many for a single call.
 */

import type { DocumentType, ExtractionResult } from '../../types/documents';
import {
  PN_GROUPS,
  PN_GROUP_SYSTEM_PROMPT,
  buildPnGroupPrompt,
  mergePnGroupResults,
  type PnGroupResult,
} from '../pn-field-groups';
import { rateLimitedCall } from '../token-budget';
import type { ProviderConfig } from '../provider-types';
import { extractJsonStr, safeParseJson } from '../utils/json-repair';
import { retryWithBackoff } from '../utils/retry';
import { buildMessageContent, type ContentInput } from '../utils/content';
import { buildFieldGroupTool } from '../utils/tool-schemas';
import type { ExtractorStrategy, UnifiedExtractionResult, CitationResult, PromptOverride } from './types';
import { extractCitationsStandard } from './generic';

// ─── Field Group Extraction ─────────────────────────────────────────────────

async function extractFieldGroup(
  input: ContentInput,
  groupIndex: number,
  config: ProviderConfig,
): Promise<PnGroupResult> {
  const group = PN_GROUPS[groupIndex];
  const userPrompt = buildPnGroupPrompt(group);
  const messageContent = buildMessageContent(input, userPrompt);

  const useToolOutput = config.provider === 'anthropic';
  const requestParams: import('../provider-types').AIRequestParams = {
    model: config.model,
    max_tokens: 8192,
    thinking: { type: 'disabled' },
    output_config: { effort: 'low' },
    system: PN_GROUP_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: messageContent }],
  };

  if (useToolOutput) {
    const { tool, toolChoice } = buildFieldGroupTool(group.fields, group.name, 'Promissory Note');
    requestParams.tools = [tool];
    requestParams.tool_choice = toolChoice;
  }

  const response = await rateLimitedCall(requestParams, config, 'stream');

  // Tool_use path: structured JSON guaranteed valid
  if (useToolOutput && response.toolInput) {
    const toolData = response.toolInput as { data?: Record<string, unknown> };
    return { data: toolData.data || {} };
  }

  // Fallback: parse JSON from fenced block
  const text = response.text;
  const jsonStr = extractJsonStr(text);
  const parsed = safeParseJson<{ data?: Record<string, unknown> }>(jsonStr, `PN group ${group.name}`);
  if (!parsed) throw new Error(`Failed to parse PN group ${group.name} response`);

  return { data: parsed.data || parsed as Record<string, unknown> };
}

// ─── Parallel Extraction ────────────────────────────────────────────────────

async function extractParallel(
  input: ContentInput,
  config: ProviderConfig,
): Promise<UnifiedExtractionResult> {
  const startTime = Date.now();

  const [groupA, groupB, groupC, groupD] = await Promise.all([
    retryWithBackoff(() => extractFieldGroup(input, 0, config), { maxRetries: 1, initialDelayMs: 1000 }),
    retryWithBackoff(() => extractFieldGroup(input, 1, config), { maxRetries: 1, initialDelayMs: 1000 }),
    retryWithBackoff(() => extractFieldGroup(input, 2, config), { maxRetries: 1, initialDelayMs: 1000 }),
    retryWithBackoff(() => extractFieldGroup(input, 3, config), { maxRetries: 1, initialDelayMs: 1000 }),
  ]);

  const elapsed = Date.now() - startTime;
  console.log(`PN parallel extraction completed in ${elapsed}ms (4 concurrent calls)`);

  return mergePnGroupResults([groupA, groupB, groupC, groupD]);
}

// ─── Promissory Note Extractor Strategy ─────────────────────────────────────

export const promissoryNoteExtractor: ExtractorStrategy = {
  type: 'promissory-note',

  detection: {
    filenamePatterns: [/promissory[\s_-]?note/i],
    textAnchors: [
      'promissory note', 'principal', 'payee', 'maker', 'interest',
      'maturity', 'due', 'pay', 'default',
    ],
    minAnchorHits: 3,
    priority: 15,
  },

  async extract(input, _promptOverride, config) {
    // PN always uses parallel extraction (89 fields too many for single call)
    return extractParallel(input, config);
  },

  async extractCitations(input, data, promptOverride, config) {
    return extractCitationsStandard(input, 'promissory-note', data, promptOverride, config);
  },
};
