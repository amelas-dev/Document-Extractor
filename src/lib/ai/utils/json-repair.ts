import type { CitationMap, TransactionCitations, LimitedPartnerCitations } from '../../types/documents';

// ─── JSON String Repair ─────────────────────────────────────────────────────

/**
 * Walk through a JSON string and escape unescaped control characters and
 * problematic quotes within string values. This handles the common case
 * where Claude includes verbatim document text containing unescaped quotes
 * or control characters inside JSON string values.
 */
export function repairJsonStrings(jsonStr: string): string {
  const chars = [...jsonStr];
  const out: string[] = [];
  let inString = false;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const prev = i > 0 ? chars[i - 1] : '';

    if (ch === '"' && prev !== '\\') {
      if (!inString) {
        inString = true;
        out.push(ch);
      } else {
        let j = i + 1;
        while (j < chars.length && (chars[j] === ' ' || chars[j] === '\t' || chars[j] === '\n' || chars[j] === '\r')) j++;
        const next = j < chars.length ? chars[j] : '';
        if (next === ':' || next === ',' || next === '}' || next === ']' || next === '') {
          inString = false;
          out.push(ch);
        } else {
          out.push('\\"');
        }
      }
      continue;
    }

    if (inString) {
      const code = ch.codePointAt(0) ?? 0;
      if (code < 0x20 && prev !== '\\') {
        if (ch === '\n') out.push('\\n');
        else if (ch === '\r') out.push('\\r');
        else if (ch === '\t') out.push('\\t');
        else out.push('\\u' + code.toString(16).padStart(4, '0'));
        continue;
      }
    }

    out.push(ch);
  }

  return out.join('');
}

export function tryRepairJson(jsonStr: string): string | null {
  let str = repairJsonStrings(jsonStr.trim());

  try {
    JSON.parse(str);
    return str;
  } catch {
    // Continue with structural repairs
  }

  str = str.replace(/,\s*$/, '');

  const quoteCount = (str.match(/(?<!\\)"/g) || []).length;
  if (quoteCount % 2 !== 0) {
    const lastQuote = str.lastIndexOf('"');
    str = str.substring(0, lastQuote) + '"';
    str = str.replace(/,\s*"[^"]*"\s*:\s*"[^"]*"?\s*$/, '');
    str = str.replace(/,\s*$/, '');
  }

  let braces = 0;
  let brackets = 0;
  let inStr = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '"' && (i === 0 || str[i - 1] !== '\\')) {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;
    if (ch === '{') braces++;
    else if (ch === '}') braces--;
    else if (ch === '[') brackets++;
    else if (ch === ']') brackets--;
  }

  for (let i = 0; i < brackets; i++) str += ']';
  for (let i = 0; i < braces; i++) str += '}';

  try {
    JSON.parse(str);
    return str;
  } catch {
    return null;
  }
}

// ─── JSON Extraction from AI responses ──────────────────────────────────────

/**
 * Try to parse JSON, repairing malformed strings if needed.
 * Returns parsed object or null. Logs a warning with context on repair.
 */
export function safeParseJson<T = unknown>(jsonStr: string, context: string): T | null {
  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    const repaired = tryRepairJson(jsonStr);
    if (repaired) {
      console.warn(`JSON repair succeeded for ${context} (${jsonStr.length} chars).`);
      return JSON.parse(repaired) as T;
    }
    return null;
  }
}

export function extractJsonStr(text: string): string {
  const dataFence = text.match(/```json-data\s*([\s\S]*?)\s*```/);
  if (dataFence) return dataFence[1];

  const fenceMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
  if (fenceMatch) return fenceMatch[1];

  const trimmed = text.trim();
  if (trimmed.startsWith('{')) return trimmed;

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return text.substring(start, end + 1);
  }
  throw new Error('Could not find valid JSON in Claude response');
}

export function extractCitationJsonStr(text: string): string | null {
  const citFence = text.match(/```json-citations\s*([\s\S]*?)\s*```/);
  if (citFence) return citFence[1];
  return null;
}

export function safeParseCitations(text: string): {
  citations: CitationMap | null;
  transactionCitations: TransactionCitations[] | null;
  limitedPartnerCitations: LimitedPartnerCitations[] | null;
} {
  const citJsonStr = extractCitationJsonStr(text);
  if (!citJsonStr) return { citations: null, transactionCitations: null, limitedPartnerCitations: null };

  const parsed = safeParseJson<{
    _citations?: CitationMap;
    _transactionCitations?: TransactionCitations[];
    _limitedPartnerCitations?: LimitedPartnerCitations[];
  }>(citJsonStr, 'citation block');
  if (parsed) {
    return {
      citations: parsed._citations || null,
      transactionCitations: parsed._transactionCitations || null,
      limitedPartnerCitations: parsed._limitedPartnerCitations || null,
    };
  }

  console.warn('Citation JSON block could not be parsed. Citations will be fetched separately.');
  return { citations: null, transactionCitations: null, limitedPartnerCitations: null };
}
