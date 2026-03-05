/**
 * Text search utilities for locating extracted values in document previews.
 * Uses multiple matching strategies: exact, normalized (strip formatting),
 * variant forms (PDF rendering differences), and token-based.
 * When multiple matches exist, uses contextual heuristics + optional field label
 * proximity to pick the best one.
 */

export interface SearchResult {
  found: boolean;
  matchIndex: number;
  matchLength: number;
  matchedText: string;
}

export interface ScoredSearchResult extends SearchResult {
  pageIndex?: number;
  score: number;
}

const NOT_FOUND: SearchResult = {
  found: false,
  matchIndex: -1,
  matchLength: 0,
  matchedText: '',
};

/** Escape special regex characters in a string */
export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Strip currency symbols, commas, percent signs, and extra whitespace */
export function normalizeForSearch(str: string): string {
  return str
    .replace(/[$€£¥%,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Map a position in normalized text back to the corresponding position in the original text */
function mapNormIndexToOriginal(fullText: string, normTargetPos: number): number {
  let origPos = 0;
  let normPos = 0;
  while (normPos < normTargetPos && origPos < fullText.length) {
    const ch = fullText[origPos];
    if (!/[$€£¥%,]/.test(ch) && !(ch === ' ' && origPos > 0 && fullText[origPos - 1] === ' ')) {
      normPos++;
    }
    origPos++;
  }
  return origPos;
}

/**
 * Score a match based on its surrounding context to determine if it's a value occurrence
 * vs a label/header occurrence. Higher score = more likely to be the actual value.
 */
function scoreMatchContext(
  fullText: string,
  matchIndex: number,
  matchLength: number,
  fullTextLength: number
): number {
  let score = 50; // Base score

  // Get 80 chars before and after the match for context analysis
  const beforeStart = Math.max(0, matchIndex - 80);
  const afterEnd = Math.min(fullText.length, matchIndex + matchLength + 80);
  const before = fullText.substring(beforeStart, matchIndex);
  const after = fullText.substring(matchIndex + matchLength, afterEnd);

  // Get the immediate chars before/after
  const immediateBefore = before.slice(-20);
  const immediateAfter = after.slice(0, 20);

  // STRONG POSITIVE: Match appears after a value delimiter (colon, tab, pipe, arrow, equals)
  if (/[:\t|→=>]\s*$/.test(immediateBefore)) {
    score += 40;
  }

  // STRONG NEGATIVE: Match appears BEFORE a colon (meaning it's likely a label)
  if (/^\s*:/.test(immediateAfter)) {
    score -= 50;
  }

  // WORD BOUNDARY: Standalone match (whitespace/punctuation on both sides)
  const charBefore = matchIndex > 0 ? fullText[matchIndex - 1] : ' ';
  const charAfter = matchIndex + matchLength < fullText.length
    ? fullText[matchIndex + matchLength] : ' ';
  const isWordBoundaryBefore = /[\s\n\r,;:|\t]/.test(charBefore) || matchIndex === 0;
  const isWordBoundaryAfter = /[\s\n\r,;:|\t]/.test(charAfter) ||
    matchIndex + matchLength >= fullText.length;

  if (isWordBoundaryBefore && isWordBoundaryAfter) {
    score += 30; // Standalone match, strongly preferred
  }

  // EMBEDDED NUMBER PENALTY: If digits are adjacent, the match is inside a larger number
  if (/\d/.test(charBefore) || /\d/.test(charAfter)) {
    score -= 25;
  }

  // POSITIVE: Match is at start of line (possibly a table cell value)
  if (/\n\s*$/.test(immediateBefore) || matchIndex === 0) {
    score += 10;
  }

  // POSITIVE: Match is followed by end of line or end of text (standalone value)
  if (/^\s*(\n|$)/.test(immediateAfter)) {
    score += 10;
  }

  // POSITIVE: Surrounded by numeric/financial content (table row context)
  const contextWindow = before.slice(-40) + after.slice(0, 40);
  const numericChars = (contextWindow.match(/[\d.$,%-]/g) || []).length;
  const numericDensity = contextWindow.length > 0 ? numericChars / contextWindow.length : 0;
  score += numericDensity * 20;

  // WEAK POSITIVE: Prefer matches later in the document (values come after labels)
  if (fullTextLength > 0) {
    score += (matchIndex / fullTextLength) * 10;
  }

  // NEGATIVE: Match is part of a heading-like line (ALL CAPS before it)
  const lineBeforeMatch = before.split('\n').pop() || '';
  if (lineBeforeMatch.length > 3 && lineBeforeMatch === lineBeforeMatch.toUpperCase() && /[A-Z]/.test(lineBeforeMatch)) {
    score -= 15;
  }

  return score;
}

/**
 * Generate variant search forms for values that PDF text layers may render differently.
 * E.g., "$0.00" → ["0.00", ".00"], "$4,800,000.00" → ["4800000.00"]
 */
function generateSearchVariants(search: string): string[] {
  const variants: string[] = [];

  // Strip leading currency symbols and parens
  const stripped = search.replace(/^[$€£¥()\s]+/, '').replace(/[)]+$/, '');
  if (stripped && stripped !== search && stripped.length >= 2) {
    variants.push(stripped);
  }

  // For values like "0.00", also try ".00" (PDF may omit leading zero)
  const base = stripped || search;
  if (/^0\./.test(base)) {
    variants.push(base.substring(1)); // ".00"
  }

  // Strip commas from numbers: "4,800,000.00" → "4800000.00"
  const noCommas = base.replace(/,/g, '');
  if (noCommas !== base && noCommas.length >= 2) {
    variants.push(noCommas);
  }

  return variants;
}

/**
 * Search for a value in the full text using multiple strategies (returns first match).
 * For better accuracy with multi-occurrence values, use searchAllInText + selectBestMatch.
 */
export function searchInText(fullText: string, searchValue: string): SearchResult {
  if (!fullText || !searchValue || !searchValue.trim()) return NOT_FOUND;

  const search = searchValue.trim();

  // Strategy 1: Exact case-insensitive match
  const exactIndex = fullText.toLowerCase().indexOf(search.toLowerCase());
  if (exactIndex !== -1) {
    return {
      found: true,
      matchIndex: exactIndex,
      matchLength: search.length,
      matchedText: fullText.substring(exactIndex, exactIndex + search.length),
    };
  }

  // Strategy 2: Normalized match (strip $, commas, %, etc.)
  const normalizedSearch = normalizeForSearch(search);
  if (normalizedSearch && normalizedSearch !== search.trim()) {
    const normalizedText = normalizeForSearch(fullText);
    const normIndex = normalizedText.toLowerCase().indexOf(normalizedSearch.toLowerCase());
    if (normIndex !== -1) {
      const origPos = mapNormIndexToOriginal(fullText, normIndex);
      const endOrigPos = mapNormIndexToOriginal(fullText, normIndex + normalizedSearch.length);
      const matchedText = fullText.substring(origPos, endOrigPos);
      return {
        found: true,
        matchIndex: origPos,
        matchLength: matchedText.length,
        matchedText,
      };
    }
  }

  // Strategy 2.5: Try variant forms (PDF rendering differences)
  const variants = generateSearchVariants(search);
  for (const variant of variants) {
    const vIdx = fullText.toLowerCase().indexOf(variant.toLowerCase());
    if (vIdx !== -1) {
      return {
        found: true,
        matchIndex: vIdx,
        matchLength: variant.length,
        matchedText: fullText.substring(vIdx, vIdx + variant.length),
      };
    }
  }

  // Strategy 3: Token-based matching (find consecutive words)
  const tokens = search.split(/\s+/).filter((t) => t.length > 2);
  if (tokens.length >= 2) {
    const pattern = tokens.map(escapeRegex).join('[\\s\\S]{0,20}');
    const regex = new RegExp(pattern, 'i');
    const match = fullText.match(regex);
    if (match && match.index != null) {
      return {
        found: true,
        matchIndex: match.index,
        matchLength: match[0].length,
        matchedText: match[0],
      };
    }
  }

  return NOT_FOUND;
}

/**
 * Find ALL occurrences of a search value in the full text.
 * Returns scored results for context-aware ranking.
 * Optional labelText enables field-label proximity scoring.
 */
export function searchAllInText(
  fullText: string,
  searchValue: string,
  labelText?: string | null
): ScoredSearchResult[] {
  if (!fullText || !searchValue || !searchValue.trim()) return [];

  const search = searchValue.trim();
  const results: ScoredSearchResult[] = [];

  // Strategy 1: Find ALL exact case-insensitive matches
  const lowerFull = fullText.toLowerCase();
  const lowerSearch = search.toLowerCase();
  let pos = 0;
  while (pos < lowerFull.length) {
    const idx = lowerFull.indexOf(lowerSearch, pos);
    if (idx === -1) break;
    const matchedText = fullText.substring(idx, idx + search.length);
    results.push({
      found: true,
      matchIndex: idx,
      matchLength: search.length,
      matchedText,
      score: scoreMatchContext(fullText, idx, search.length, fullText.length),
    });
    pos = idx + 1;
    if (results.length >= 50) break;
  }

  // Strategy 2: If no exact matches, try ALL normalized matches
  if (results.length === 0) {
    const normalizedSearch = normalizeForSearch(search);
    if (normalizedSearch && normalizedSearch !== search.trim()) {
      const normalizedText = normalizeForSearch(fullText);
      const lowerNorm = normalizedText.toLowerCase();
      const lowerNormSearch = normalizedSearch.toLowerCase();
      let normPos = 0;
      while (normPos < lowerNorm.length) {
        const normIdx = lowerNorm.indexOf(lowerNormSearch, normPos);
        if (normIdx === -1) break;
        const origPos = mapNormIndexToOriginal(fullText, normIdx);
        const endOrigPos = mapNormIndexToOriginal(fullText, normIdx + normalizedSearch.length);
        const matchedText = fullText.substring(origPos, endOrigPos);
        results.push({
          found: true,
          matchIndex: origPos,
          matchLength: matchedText.length,
          matchedText,
          score: scoreMatchContext(fullText, origPos, matchedText.length, fullText.length),
        });
        normPos = normIdx + 1;
        if (results.length >= 50) break;
      }
    }
  }

  // Strategy 2.5: If still no matches, try variant forms (PDF rendering differences)
  if (results.length === 0) {
    const variants = generateSearchVariants(search);
    for (const variant of variants) {
      const lowerVariant = variant.toLowerCase();
      let vPos = 0;
      while (vPos < lowerFull.length) {
        const vIdx = lowerFull.indexOf(lowerVariant, vPos);
        if (vIdx === -1) break;
        results.push({
          found: true,
          matchIndex: vIdx,
          matchLength: variant.length,
          matchedText: fullText.substring(vIdx, vIdx + variant.length),
          score: scoreMatchContext(fullText, vIdx, variant.length, fullText.length),
        });
        vPos = vIdx + 1;
        if (results.length >= 50) break;
      }
      if (results.length > 0) break; // Found matches with this variant, stop
    }
  }

  // Strategy 3: If still no matches, try token-based
  if (results.length === 0) {
    const tokens = search.split(/\s+/).filter((t) => t.length > 2);
    if (tokens.length >= 2) {
      const pattern = tokens.map(escapeRegex).join('[\\s\\S]{0,20}');
      const regex = new RegExp(pattern, 'gi');
      let match;
      while ((match = regex.exec(fullText)) !== null) {
        results.push({
          found: true,
          matchIndex: match.index,
          matchLength: match[0].length,
          matchedText: match[0],
          score: scoreMatchContext(fullText, match.index, match[0].length, fullText.length),
        });
        if (results.length >= 50) break;
      }
    }
  }

  // Label proximity scoring: if a field label is provided, boost matches near their label
  if (labelText && results.length > 1) {
    applyLabelProximityScoring(fullText, results, labelText);
  }

  return results;
}

/**
 * When multiple matches exist for the same value, boost the score of matches
 * that appear near the field label text. For example, if searching for "$4,800,000.00"
 * with label "Current Balance", the match near "Current Balance" in the document
 * gets a bonus.
 */
function applyLabelProximityScoring(
  fullText: string,
  results: ScoredSearchResult[],
  labelText: string
): void {
  const lowerText = fullText.toLowerCase();
  const lowerLabel = labelText.toLowerCase();

  // Find all occurrences of the label in the text
  const labelPositions: number[] = [];
  let lPos = 0;
  while (lPos < lowerText.length) {
    const lIdx = lowerText.indexOf(lowerLabel, lPos);
    if (lIdx === -1) break;
    labelPositions.push(lIdx);
    lPos = lIdx + 1;
    if (labelPositions.length >= 20) break;
  }

  if (labelPositions.length === 0) return;

  for (const result of results) {
    // Find the closest label that appears BEFORE the match (label → value pattern)
    let bestDistance = Infinity;
    for (const labelPos of labelPositions) {
      const labelEnd = labelPos + labelText.length;
      const distance = result.matchIndex - labelEnd;
      // Label should appear before the match, within 300 chars
      if (distance >= 0 && distance < 300 && distance < bestDistance) {
        bestDistance = distance;
      }
    }

    if (bestDistance < Infinity) {
      // Closer to label = higher bonus (max +50 at distance 0, min +25 at distance 300)
      result.score += 50 - (bestDistance / 300) * 25;
    }
  }
}

/**
 * Select the best match from an array of scored results.
 * If there's only one match, returns it directly.
 * If there are multiple, picks the one with the highest score.
 */
export function selectBestMatch(
  results: ScoredSearchResult[],
  _fullTextLength?: number
): ScoredSearchResult | null {
  if (results.length === 0) return null;
  if (results.length === 1) return results[0];

  return results.reduce((best, current) => {
    return current.score > best.score ? current : best;
  });
}

export interface TextSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Split text into segments with highlighted portions marked.
 * Uses multi-match search with context scoring to find the best match.
 * Optional labelText enables field-label proximity disambiguation.
 */
export function splitWithHighlights(
  text: string,
  searchValue: string | null | undefined,
  labelText?: string | null
): TextSegment[] {
  if (!searchValue || !searchValue.trim() || !text) {
    return [{ text, highlighted: false }];
  }

  const allResults = searchAllInText(text, searchValue, labelText);
  const best = selectBestMatch(allResults, text.length);

  if (!best || !best.found) {
    return [{ text, highlighted: false }];
  }

  const segments: TextSegment[] = [];
  const { matchIndex, matchLength } = best;

  if (matchIndex > 0) {
    segments.push({ text: text.substring(0, matchIndex), highlighted: false });
  }
  segments.push({ text: text.substring(matchIndex, matchIndex + matchLength), highlighted: true });
  if (matchIndex + matchLength < text.length) {
    segments.push({ text: text.substring(matchIndex + matchLength), highlighted: false });
  }

  return segments;
}
