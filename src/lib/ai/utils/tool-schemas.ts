/**
 * Tool schema builders for structured output via Anthropic tool_use.
 *
 * Instead of asking the model to return JSON in fenced blocks (which requires
 * regex extraction + multi-pass repair), we define a tool with a JSON Schema
 * and force the model to call it. This guarantees valid JSON matching the
 * schema and eliminates the repair pipeline for these paths.
 */

import type { AITool, AIToolChoice } from '../provider-types';

// ─── Gap-fill tool ───────────────────────────────────────────────────────────

/**
 * Build a tool definition for gap-fill extraction.
 * The schema has a `data` object with string properties for each field to fill.
 */
export function buildGapFillTool(
  fieldKeys: string[],
  documentType: string,
): { tool: AITool; toolChoice: AIToolChoice } {
  const properties: Record<string, { type: string; description: string }> = {};
  for (const key of fieldKeys) {
    properties[key] = {
      type: 'string',
      description: `Value for ${key}, or "N/A" if not found`,
    };
  }

  return {
    tool: {
      name: 'submit_extraction',
      description: `Submit extracted fields for a ${documentType} document. Every field must have a value (use "N/A" if not found in the document).`,
      input_schema: {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            properties,
            required: fieldKeys,
          },
        },
        required: ['data'],
      },
    },
    toolChoice: { type: 'tool', name: 'submit_extraction' },
  };
}

// ─── Field group tool (LPA / PN parallel extraction) ─────────────────────────

/**
 * Build a tool definition for parallel field group extraction.
 * Fields come from the group's field definitions (key → description).
 */
export function buildFieldGroupTool(
  fields: Record<string, string>,
  groupName: string,
  documentType: string,
): { tool: AITool; toolChoice: AIToolChoice } {
  const properties: Record<string, { type: string; description: string }> = {};
  const required: string[] = [];

  for (const [key, desc] of Object.entries(fields)) {
    properties[key] = {
      type: 'string',
      description: desc,
    };
    required.push(key);
  }

  return {
    tool: {
      name: 'submit_extraction',
      description: `Submit extracted ${groupName} fields from a ${documentType} document. Use "N/A" for fields not found.`,
      input_schema: {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            properties,
            required,
          },
        },
        required: ['data'],
      },
    },
    toolChoice: { type: 'tool', name: 'submit_extraction' },
  };
}

// ─── LP array tool (LPA limited partners) ────────────────────────────────────

/**
 * Build a tool definition for limited partner array extraction.
 */
export function buildLimitedPartnersTool(): { tool: AITool; toolChoice: AIToolChoice } {
  const lpProperties: Record<string, { type: string; description: string }> = {
    lpName: { type: 'string', description: 'Name of the limited partner' },
    lpAddress: { type: 'string', description: 'Address of the limited partner' },
    lpCapitalCommitment: { type: 'string', description: 'Capital commitment amount with currency' },
    lpUnpaidCapitalCommitment: { type: 'string', description: 'Unpaid capital commitment with currency' },
    lpPercentageInterest: { type: 'string', description: 'Percentage interest in the partnership' },
    lpIsErisa: { type: 'string', description: 'Yes/No — ERISA plan investor' },
    lpIsTaxExempt: { type: 'string', description: 'Yes/No — Tax-exempt entity' },
    lpIsNonUs: { type: 'string', description: 'Yes/No — Non-U.S. person' },
    lpUbtiBlockerElection: { type: 'string', description: 'Yes/No — UBTI blocker election' },
    lpEciBlockerElection: { type: 'string', description: 'Yes/No — ECI blocker election' },
    lpIsGovernmentPlan: { type: 'string', description: 'Yes/No — Government plan' },
    lpIsBhcPartner: { type: 'string', description: 'Yes/No — BHC partner' },
    lpIsAffiliatedInvestor: { type: 'string', description: 'Yes/No — Affiliated investor' },
  };

  return {
    tool: {
      name: 'submit_extraction',
      description: 'Submit extracted limited partners from the LPA schedule. Use "N/A" for unknown fields.',
      input_schema: {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            properties: {
              limitedPartners: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: lpProperties,
                },
              },
            },
            required: ['limitedPartners'],
          },
        },
        required: ['data'],
      },
    },
    toolChoice: { type: 'tool', name: 'submit_extraction' },
  };
}
