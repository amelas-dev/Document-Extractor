import { DefinitionLibraryPayload } from '../types/definitions';
import { CitationMap } from '../types/documents';
import { SYSTEM_PROMPT } from './prompts';

/**
 * Generates the citation-only system prompt (Stage 2: citations for already-extracted data).
 */
export function buildCitationSystemPrompt(): string {
  return `You are a document citation specialist. You are given a document and its already-extracted data fields. Your task is to locate each extracted value in the document and provide precise citations.

Rules:
- For EVERY field that is not "N/A", provide a citation with "sourceText" and "sourcePage"
- "sourceText" MUST be a verbatim snippet from the document (20-80 chars) that contains the extracted value plus its surrounding context (e.g., the field label and value together). It must be an exact substring of the document's visible text.
- "sourcePage" is the 1-indexed page number where the value appears (null if unknown or single-page)
- For N/A fields, omit the citation entry entirely
- For transactions, include a "_transactionCitations" array parallel to "transactions", where each entry maps transaction field keys to their citation objects
- Return ONLY valid JSON wrapped in \`\`\`json-citations fences
- Do not add any commentary outside the JSON block`;
}

/**
 * Generates the citation-only user prompt from extracted data.
 */
export function buildCitationUserPrompt(
  documentType: string,
  data: Record<string, unknown>
): string {
  const fields: string[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (key === 'transactions' || key === 'limitedPartners') continue;
    if (value && value !== 'N/A') {
      fields.push(`  "${key}": ${JSON.stringify(value)}`);
    }
  }

  const transactions = data.transactions as Array<Record<string, unknown>> | undefined;
  let txSection = '';
  if (transactions && Array.isArray(transactions) && transactions.length > 0) {
    txSection = `\n\nExtracted transactions (${transactions.length} rows):\n${JSON.stringify(transactions, null, 2)}`;
  }

  const limitedPartners = data.limitedPartners as Array<Record<string, unknown>> | undefined;
  let lpSection = '';
  if (limitedPartners && Array.isArray(limitedPartners) && limitedPartners.length > 0) {
    lpSection = `\n\nExtracted limited partners (${limitedPartners.length} entries):\n${JSON.stringify(limitedPartners, null, 2)}`;
  }

  return `Given the document above, locate each extracted value and provide citations.

Document type: "${documentType}"

Extracted fields:
{
${fields.join(',\n')}
}${txSection}${lpSection}

Return JSON in this exact structure:
\`\`\`json-citations
{
  "_citations": {
    "fieldKey": { "sourceText": "verbatim snippet from document containing the value", "sourcePage": 1 }
  }${transactions && transactions.length > 0 ? `,
  "_transactionCitations": [
    {
      "description": { "sourceText": "...", "sourcePage": 2 },
      "amount": { "sourceText": "...", "sourcePage": 2 }
    }
  ]` : ''}${limitedPartners && limitedPartners.length > 0 ? `,
  "_limitedPartnerCitations": [
    {
      "lpName": { "sourceText": "...", "sourcePage": 1 },
      "lpCapitalCommitment": { "sourceText": "...", "sourcePage": 1 }
    }
  ]` : ''}
}
\`\`\``;
}

/**
 * Re-exports the system prompt from prompts.ts (single source of truth).
 */
export function buildSystemPrompt(): string {
  return SYSTEM_PROMPT;
}

/**
 * Generates the unified extraction prompt dynamically from the definition library.
 * Produces the same format as the static UNIFIED_PROMPT but using the library data.
 */
export function buildUnifiedPrompt(payload: DefinitionLibraryPayload): string {
  const sections: string[] = [];

  sections.push(
    'Classify this document into one of the following types and extract the relevant fields.'
  );
  sections.push('');
  sections.push('## Document Types and Their Fields');
  sections.push('');

  const typeKeys: string[] = [];

  for (const [typeKey, typeDef] of Object.entries(payload.documentTypes)) {
    typeKeys.push(typeKey);
    sections.push(`### Type: "${typeKey}" \u2014 ${typeDef.label}`);
    sections.push('{');

    // Check if this is a type that has transactions
    const hasTransactions =
      typeKey === 'bank-statement' || typeKey === 'loan-statement';

    for (const field of typeDef.fields) {
      const contextHint = field.contextNote
        ? ` \u2014 Context: ${field.contextNote}`
        : '';
      const aliasHint =
        field.aliases.length > 0
          ? ` (also known as: ${field.aliases.join(', ')})`
          : '';
      sections.push(`  "${field.key}": "${field.description}${contextHint}${aliasHint}",`);
    }

    // Always include the transactions schema for bank/loan statements
    if (hasTransactions) {
      sections.push(
        '  "transactions": [{ "date": "", "description": "", "amount": "", "type": "debit or credit", "balance": "" }]'
      );
    }

    // Always include expense report nested schemas
    if (typeKey === 'expense-report') {
      sections.push(
        '  "expenseLineItems": [{ "date": "", "expenseType": "", "vendor": "", "description": "", "city": "", "amount": "", "paymentType": "" }],'
      );
      sections.push(
        '  "receipts": [{ "vendor": "", "date": "", "amount": "", "description": "", "sourcePage": null }],'
      );
      sections.push(
        '  "auditResults": [{ "lineItemIndex": 0, "receiptIndex": null, "status": "matched|amount-mismatch|missing-receipt", "reportedAmount": "", "receiptAmount": null, "amountDifference": null, "notes": "" }],'
      );
      sections.push(
        '  "auditSummary": { "totalLineItems": 0, "matched": 0, "amountMismatches": 0, "missingReceipts": 0, "unmatchedReceipts": 0, "reportTotal": "", "receiptTotal": "", "isClean": true }'
      );
    }

    // Always include the limitedPartners schema for LPA
    if (typeKey === 'lpa') {
      sections.push(
        '  "limitedPartners": [{ "lpName": "", "lpAddress": "", "lpCapitalCommitment": "", "lpUnpaidCapitalCommitment": "", "lpPercentageInterest": "", "lpIsErisa": "Y/N", "lpIsTaxExempt": "Y/N", "lpIsNonUs": "Y/N", "lpUbtiBlockerElection": "Y/N", "lpEciBlockerElection": "Y/N", "lpIsGovernmentPlan": "Y/N", "lpIsBhcPartner": "Y/N", "lpIsAffiliatedInvestor": "Y/N" }]'
      );
    }

    sections.push('}');
    sections.push('');
  }

  sections.push('## Response Format');
  sections.push('');
  sections.push('Return exactly TWO fenced JSON blocks:');
  sections.push('');
  sections.push('```json-data');
  sections.push('{');
  sections.push(
    `  "documentType": "<one of: ${typeKeys.join(', ')}>",`
  );
  sections.push('  "data": {');
  sections.push('    // fields matching the identified document type above');
  sections.push('  }');
  sections.push('}');
  sections.push('```');
  sections.push('');
  sections.push('```json-citations');
  sections.push('{');
  sections.push('  "_citations": {');
  sections.push('    "fieldKey": { "sourceText": "verbatim snippet from document containing the value", "sourcePage": 1 }');
  sections.push('    // one entry per non-N/A field \u2014 sourceText must be an exact substring of the document text');
  sections.push('  },');
  sections.push('  "_transactionCitations": [');
  sections.push('    { "description": { "sourceText": "...", "sourcePage": 2 }, "amount": { "sourceText": "...", "sourcePage": 2 } }');
  sections.push('    // one entry per transaction row (only for bank-statement and loan-statement)');
  sections.push('  ]');
  sections.push('}');
  sections.push('```');

  return sections.join('\n');
}

/**
 * Post-processes extracted data to resolve aliases to canonical field keys.
 * If the AI returns a field using an alias name, it gets remapped to the canonical key.
 */
export function resolveAliases(
  data: Record<string, unknown>,
  documentType: string,
  payload: DefinitionLibraryPayload
): Record<string, unknown> {
  const typeDef = payload.documentTypes[documentType];
  if (!typeDef) return data;

  // Build alias → canonical key map
  const aliasToCanonical = new Map<string, string>();
  for (const field of typeDef.fields) {
    for (const alias of field.aliases) {
      aliasToCanonical.set(alias.toLowerCase(), field.key);
    }
  }

  if (aliasToCanonical.size === 0) return data;

  const resolved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    const canonical = aliasToCanonical.get(key.toLowerCase());
    if (canonical && !(canonical in resolved)) {
      resolved[canonical] = value;
    } else if (!(key in resolved)) {
      resolved[key] = value;
    }
  }

  return resolved;
}

/**
 * Resolves aliases in citation keys to canonical field keys.
 * Same logic as resolveAliases but applied to the CitationMap.
 */
export function resolveAliasesInCitations(
  citations: CitationMap,
  documentType: string,
  payload: DefinitionLibraryPayload
): CitationMap {
  const typeDef = payload.documentTypes[documentType];
  if (!typeDef) return citations;

  const aliasToCanonical = new Map<string, string>();
  for (const field of typeDef.fields) {
    for (const alias of field.aliases) {
      aliasToCanonical.set(alias.toLowerCase(), field.key);
    }
  }

  if (aliasToCanonical.size === 0) return citations;

  const resolved: CitationMap = {};
  for (const [key, value] of Object.entries(citations)) {
    const canonical = aliasToCanonical.get(key.toLowerCase());
    resolved[canonical || key] = value;
  }
  return resolved;
}
