'use client';

import { useEffect, useRef, useMemo } from 'react';
import { splitWithHighlights } from '@/lib/text-search';

interface TextPreviewProps {
  text: string;
  fileName: string;
  highlightText?: string | null;
  highlightLabel?: string | null;
  highlightSourceText?: string | null;
  onHighlightResult?: (found: boolean) => void;
}

export default function TextPreview({
  text,
  fileName,
  highlightText,
  highlightLabel,
  highlightSourceText,
  onHighlightResult,
}: TextPreviewProps) {
  const firstMatchRef = useRef<HTMLElement>(null);

  // Tier 1: Try sourceText (AI citation — longer, more unique)
  const sourceSegments = useMemo(
    () => highlightSourceText?.trim()
      ? splitWithHighlights(text, highlightSourceText, highlightLabel)
      : null,
    [text, highlightSourceText, highlightLabel]
  );

  // Tier 2: Fall back to extracted value
  const valueSegments = useMemo(
    () => splitWithHighlights(text, highlightText, highlightLabel),
    [text, highlightText, highlightLabel]
  );

  // Use sourceText segments if they have a match, otherwise fall back to value segments
  const sourceHasMatch = sourceSegments?.some((s) => s.highlighted) ?? false;
  const segments = sourceHasMatch ? sourceSegments! : valueSegments;
  const hasMatch = segments.some((s) => s.highlighted);

  // Notify parent whether match was found
  const hasSearch = highlightText?.trim() || highlightSourceText?.trim();
  useEffect(() => {
    if (hasSearch) {
      onHighlightResult?.(hasMatch);
    }
  }, [hasSearch, hasMatch, onHighlightResult]);

  // Auto-scroll to the first match
  useEffect(() => {
    if (hasMatch && firstMatchRef.current) {
      firstMatchRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [hasMatch, highlightText, highlightSourceText]);

  const firstHighlightedIndex = segments.findIndex((s) => s.highlighted);

  return (
    <div className="overflow-auto h-full bg-brand-light p-4">
      <div className="text-xs text-gray-500 mb-2">
        Converted text from: {fileName}
      </div>
      <pre className="whitespace-pre-wrap font-mono text-sm text-gray-800 bg-white p-4 rounded-lg border border-gray-200 leading-relaxed">
        {segments.map((seg, i) =>
          seg.highlighted ? (
            <mark
              key={i}
              ref={i === firstHighlightedIndex ? firstMatchRef : undefined}
              className="bg-amber-200/50 text-inherit rounded-sm px-0.5"
            >
              {seg.text}
            </mark>
          ) : (
            <span key={i}>{seg.text}</span>
          )
        )}
      </pre>
    </div>
  );
}
