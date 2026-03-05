/**
 * LPA (Limited Partnership Agreement) extractor.
 *
 * Uses parallel extraction: 4 field groups + LP array = 5 concurrent API calls.
 * 114 fields is too many for a single call, so we split by thematic sections.
 *
 * Also handles parallel citation extraction (5 concurrent calls).
 */

import type { DocumentType, CitationMap, LimitedPartnerCitations, ExtractionResult } from '../../types/documents';
import {
  LPA_GROUPS,
  LPA_GROUP_SYSTEM_PROMPT,
  LPA_LP_SYSTEM_PROMPT,
  buildGroupPrompt,
  buildLimitedPartnersPrompt,
  mergeLpaGroupResults,
  splitDataByGroup,
  type LpaGroupResult,
  type LpaLpResult,
} from '../lpa-field-groups';
import { getCitationPrompt } from '../prompts';
import { rateLimitedCall } from '../token-budget';
import type { ProviderConfig } from '../provider-types';
import { extractJsonStr, safeParseJson } from '../utils/json-repair';
import { retryWithBackoff } from '../utils/retry';
import { buildMessageContent, type ContentInput } from '../utils/content';
import { buildFieldGroupTool, buildLimitedPartnersTool } from '../utils/tool-schemas';
import type { ExtractorStrategy, UnifiedExtractionResult, CitationResult, PromptOverride, DetectionSignals } from './types';
import { parseCitationResponse } from './generic';

// ─── Field Group Extraction ─────────────────────────────────────────────────

async function extractFieldGroup(
  input: ContentInput,
  groupIndex: number,
  config: ProviderConfig,
): Promise<LpaGroupResult> {
  const group = LPA_GROUPS[groupIndex];
  const userPrompt = buildGroupPrompt(group);
  const messageContent = buildMessageContent(input, userPrompt);

  const useToolOutput = config.provider === 'anthropic';
  const requestParams: import('../provider-types').AIRequestParams = {
    model: config.model,
    max_tokens: 8192,
    thinking: { type: 'disabled' },
    output_config: { effort: 'low' },
    system: LPA_GROUP_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: messageContent }],
  };

  if (useToolOutput) {
    const { tool, toolChoice } = buildFieldGroupTool(group.fields, group.name, 'LPA');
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
  const parsed = safeParseJson<{ data?: Record<string, unknown> }>(jsonStr, `LPA group ${group.name}`);
  if (!parsed) throw new Error(`Failed to parse LPA group ${group.name} response`);

  return { data: parsed.data || parsed as Record<string, unknown> };
}

async function extractLimitedPartners(
  input: ContentInput,
  config: ProviderConfig,
): Promise<LpaLpResult | null> {
  const userPrompt = buildLimitedPartnersPrompt();
  const messageContent = buildMessageContent(input, userPrompt);

  const useToolOutput = config.provider === 'anthropic';
  const requestParams: import('../provider-types').AIRequestParams = {
    model: config.model,
    max_tokens: 12288,
    thinking: { type: 'disabled' },
    output_config: { effort: 'low' },
    system: LPA_LP_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: messageContent }],
  };

  if (useToolOutput) {
    const { tool, toolChoice } = buildLimitedPartnersTool();
    requestParams.tools = [tool];
    requestParams.tool_choice = toolChoice;
  }

  try {
    const response = await rateLimitedCall(requestParams, config, 'stream');

    // Tool_use path
    if (useToolOutput && response.toolInput) {
      const toolData = response.toolInput as { data?: { limitedPartners?: Array<Record<string, unknown>> } };
      const lps = toolData.data?.limitedPartners || [];
      return { data: { limitedPartners: lps } };
    }

    // Fallback: parse JSON from fenced block
    const text = response.text;
    const jsonStr = extractJsonStr(text);
    const parsed = safeParseJson<{
      data?: { limitedPartners?: Array<Record<string, unknown>> };
      limitedPartners?: Array<Record<string, unknown>>;
    }>(jsonStr, 'LP extraction');
    if (!parsed) {
      console.warn('Failed to parse LP extraction response');
      return null;
    }

    const lps = parsed.data?.limitedPartners || parsed.limitedPartners || [];
    return { data: { limitedPartners: lps } };
  } catch (error) {
    console.warn('LP extraction failed, will be empty:', error);
    return null;
  }
}

// ─── Parallel Extraction ────────────────────────────────────────────────────

async function extractParallel(
  input: ContentInput,
  config: ProviderConfig,
): Promise<UnifiedExtractionResult> {
  const startTime = Date.now();

  const [groupA, groupB, groupC, groupD, lpResult] = await Promise.all([
    retryWithBackoff(() => extractFieldGroup(input, 0, config), { maxRetries: 1, initialDelayMs: 1000 }),
    retryWithBackoff(() => extractFieldGroup(input, 1, config), { maxRetries: 1, initialDelayMs: 1000 }),
    retryWithBackoff(() => extractFieldGroup(input, 2, config), { maxRetries: 1, initialDelayMs: 1000 }),
    retryWithBackoff(() => extractFieldGroup(input, 3, config), { maxRetries: 1, initialDelayMs: 1000 }),
    retryWithBackoff(() => extractLimitedPartners(input, config), { maxRetries: 1, initialDelayMs: 1000 }),
  ]);

  const elapsed = Date.now() - startTime;
  console.log(`LPA parallel extraction completed in ${elapsed}ms (5 concurrent calls)`);

  return mergeLpaGroupResults([groupA, groupB, groupC, groupD], lpResult);
}

// ─── Parallel Citation Extraction ───────────────────────────────────────────

async function extractCitationGroup(
  input: ContentInput,
  dataSubset: Record<string, unknown>,
  config: ProviderConfig,
): Promise<CitationResult> {
  const citationPrompt = getCitationPrompt('lpa', dataSubset);
  const messageContent = buildMessageContent(input, citationPrompt.user);

  const response = await rateLimitedCall({
    model: config.model,
    max_tokens: 16384,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'low' },
    system: citationPrompt.system,
    cache_control_on_system: input.kind === 'blocks',
    messages: [{ role: 'user', content: messageContent }],
  }, config, 'stream');

  const text = response.text;

  if (response.stopReason === 'max_tokens') {
    console.warn('LPA citation group response truncated. Attempting partial recovery...');
    const start = text.indexOf('{');
    if (start !== -1) {
      const partialJson = text.substring(start);
      const parsed = safeParseJson<{ _citations?: CitationMap; _limitedPartnerCitations?: LimitedPartnerCitations[] }>(partialJson, 'truncated LPA citation group');
      if (parsed) {
        return {
          citations: parsed._citations || null,
          transactionCitations: null,
          limitedPartnerCitations: parsed._limitedPartnerCitations || null,
        };
      }
    }
    console.warn('LPA citation group truncation could not be repaired, skipping group');
    return { citations: null, transactionCitations: null, limitedPartnerCitations: null };
  }

  return parseCitationResponse(text);
}

async function extractCitationsParallel(
  input: ContentInput,
  data: Record<string, unknown>,
  config: ProviderConfig,
): Promise<CitationResult> {
  const startTime = Date.now();
  const { groups, lpData } = splitDataByGroup(data);

  const groupPromises = groups.map((groupData) => {
    const nonEmptyFields = Object.entries(groupData).filter(([, v]) => v && v !== 'N/A');
    if (nonEmptyFields.length === 0) {
      return Promise.resolve({ citations: null, transactionCitations: null, limitedPartnerCitations: null } as CitationResult);
    }
    const subset = Object.fromEntries(nonEmptyFields);
    return retryWithBackoff(
      () => extractCitationGroup(input, subset, config),
      { maxRetries: 1, initialDelayMs: 1000 },
    );
  });

  const lpPromise = lpData && lpData.length > 0
    ? retryWithBackoff(
        () => extractCitationGroup(input, { limitedPartners: lpData }, config),
        { maxRetries: 1, initialDelayMs: 1000 },
      )
    : Promise.resolve({ citations: null, transactionCitations: null, limitedPartnerCitations: null } as CitationResult);

  const [g0, g1, g2, g3, lpCitations] = await Promise.all([...groupPromises, lpPromise]);

  const elapsed = Date.now() - startTime;
  console.log(`LPA parallel citation extraction completed in ${elapsed}ms`);

  const mergedCitations: CitationMap = {};
  for (const result of [g0, g1, g2, g3]) {
    if (result.citations) {
      Object.assign(mergedCitations, result.citations);
    }
  }

  return {
    citations: Object.keys(mergedCitations).length > 0 ? mergedCitations : null,
    transactionCitations: null,
    limitedPartnerCitations: lpCitations.limitedPartnerCitations || null,
  };
}

// ─── LPA Extractor Strategy ─────────────────────────────────────────────────

export const lpaExtractor: ExtractorStrategy = {
  type: 'lpa',

  detection: {
    filenamePatterns: [/\blpa\b|side[\s_-]?letter|limited[\s_-]?partner/i],
    textAnchors: [
      'limited partnership agreement', 'general partner', 'capital commitment',
      'distribution', 'waterfall', 'management fee', 'carried interest',
      'clawback', 'limited partner',
    ],
    minAnchorHits: 2,
    priority: 20, // High — check before unit-purchase-agreement
  },

  async extract(input, _promptOverride, config) {
    // LPA always uses parallel extraction (114 fields too many for single call)
    // Ignores promptOverride because the parallel groups have their own optimized prompts
    return extractParallel(input, config);
  },

  async extractCitations(input, data, _promptOverride, config) {
    return extractCitationsParallel(input, data, config);
  },
};
