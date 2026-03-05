'use client';

import { useState, useEffect } from 'react';
import { PreviewErrorPlaceholder } from './document-preview';

interface ImagePreviewProps {
  fileUrl: string;
  fileName: string;
  highlightText?: string | null;
  highlightSourceText?: string | null;
  onHighlightResult?: (found: boolean) => void;
}

export default function ImagePreview({
  fileUrl,
  fileName,
  highlightText,
  highlightSourceText,
  onHighlightResult,
}: ImagePreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [loadError, setLoadError] = useState(false);

  // Report highlight result based on whether we have a citation
  useEffect(() => {
    const hasSearch = highlightText?.trim() || highlightSourceText?.trim();
    if (!hasSearch) return;

    // If we have a sourceText citation, the callout card serves as "found"
    if (highlightSourceText?.trim()) {
      onHighlightResult?.(true);
    } else {
      onHighlightResult?.(false);
    }
  }, [highlightText, highlightSourceText, onHighlightResult]);

  const hasSearch = highlightText?.trim() || highlightSourceText?.trim();

  if (loadError) {
    return (
      <PreviewErrorPlaceholder
        icon="image"
        title="Unable to Load Image"
        subtitle="This image couldn't be displayed. It may be damaged or in an unsupported format."
      />
    );
  }

  return (
    <div className="overflow-auto h-full bg-brand-light p-4 flex flex-col">
      {/* Citation callout card — shown when AI provides a sourceText */}
      {highlightSourceText?.trim() ? (
        <div className="bg-amber-50 border border-amber-300 rounded-lg px-3 py-2.5 text-xs mb-3 shrink-0">
          <div className="flex items-center gap-2 mb-1.5">
            <svg className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-medium text-amber-800">Source Citation</span>
          </div>
          <div className="font-mono text-amber-900 bg-amber-100/60 rounded px-2 py-1.5 leading-relaxed">
            {highlightSourceText}
          </div>
          <div className="text-amber-600 mt-1.5">
            Verify this text appears in the document image above.
          </div>
        </div>
      ) : hasSearch ? (
        <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-500 flex items-center gap-2 mb-3 shrink-0">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>No citation available for this field</span>
        </div>
      ) : null}

      <div className="flex items-center gap-2 mb-3 shrink-0">
        <button
          onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}
          className="px-3 sm:px-2 py-2 sm:py-1 text-xs bg-white border border-gray-300 rounded hover:bg-brand-light transition-colors"
        >
          -
        </button>
        <span className="text-xs text-brand-gray/70">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
          className="px-3 sm:px-2 py-2 sm:py-1 text-xs bg-white border border-gray-300 rounded hover:bg-brand-light transition-colors"
        >
          +
        </button>
        <button
          onClick={() => setZoom(1)}
          className="px-3 sm:px-2 py-2 sm:py-1 text-xs bg-white border border-gray-300 rounded hover:bg-brand-light transition-colors"
        >
          Reset
        </button>
      </div>
      <div className="flex-1 overflow-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={fileUrl}
          alt={fileName}
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
          className="max-w-none"
          onError={() => setLoadError(true)}
        />
      </div>
    </div>
  );
}
