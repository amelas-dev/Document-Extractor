'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import type { TextContent, TextItem } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { searchAllInText, selectBestMatch, ScoredSearchResult } from '@/lib/text-search';
import { PreviewErrorPlaceholder } from './document-preview';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfPreviewProps {
  fileUrl: string;
  onLoad?: (numPages: number) => void;
  onPageChange?: (page: number) => void;
  highlightText?: string | null;
  highlightLabel?: string | null;
  highlightSourceText?: string | null;
  highlightSourcePage?: number | null;
  onHighlightResult?: (found: boolean) => void;
}

function clearPdfHighlights(container: HTMLDivElement | null) {
  if (!container) return;
  // Remove overlay highlight divs (appended to .react-pdf__Page containers)
  const highlighted = container.querySelectorAll('[data-highlight="true"]');
  highlighted.forEach((el) => el.remove());
}

interface TextItemSegment {
  item: TextItem;
  start: number; // char offset in concatenated page text
  end: number;
}

interface PageMatch {
  result: ScoredSearchResult;
  pageIdx: number;
  pageText: string;
  segments: TextItemSegment[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PageProxyLike = { getViewport: (params: { scale: number }) => any };

/** Matrix multiply — same as PDF.js Util.transform (composes two 6-element affine matrices) */
function matMul(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function highlightInPdfTextLayer(
  container: HTMLDivElement,
  searchText: string,
  pageTextContents: Map<number, TextContent>,
  pageProxies: Map<number, PageProxyLike>,
  labelText?: string | null,
  sourcePageHint?: number | null
): { found: boolean; firstElement?: Element } {
  const search = searchText.trim();
  if (!search) return { found: false };

  // Phase 1: Collect ALL matches across ALL pages using TextItem data
  const allMatches: PageMatch[] = [];

  for (const [pageIdx, textContent] of pageTextContents.entries()) {
    // Filter to only TextItem objects (skip TextMarkedContent wrappers)
    const textItems = textContent.items.filter(
      (item): item is TextItem => 'str' in item && item.str.length > 0
    );
    if (textItems.length === 0) continue;

    // Build concatenated text with TextItem boundaries (space-separated)
    const segments: TextItemSegment[] = [];
    let fullText = '';
    for (const item of textItems) {
      const text = item.str;
      if (fullText.length > 0 && text.length > 0) {
        fullText += ' ';
      }
      segments.push({ item, start: fullText.length, end: fullText.length + text.length });
      fullText += text;
    }

    // Find all matches on this page using multi-strategy search with label
    const results = searchAllInText(fullText, search, labelText);
    for (const result of results) {
      allMatches.push({
        result: { ...result, pageIndex: pageIdx },
        pageIdx,
        pageText: fullText,
        segments,
      });
    }
  }

  if (allMatches.length === 0) return { found: false };

  // Phase 2: Label proximity scoring — same page + cross-page (previous page) fallback
  if (labelText && allMatches.length > 1) {
    const lowerLabel = labelText.toLowerCase();

    // Build a map of lowercased page texts for cross-page lookup
    const pageTextsLower: Map<number, string> = new Map();
    for (const match of allMatches) {
      if (!pageTextsLower.has(match.pageIdx)) {
        pageTextsLower.set(match.pageIdx, match.pageText.toLowerCase());
      }
    }

    for (const match of allMatches) {
      const lowerPageText = pageTextsLower.get(match.pageIdx) || match.pageText.toLowerCase();
      // Same-page check: label appears before the value
      const labelIdx = lowerPageText.lastIndexOf(lowerLabel, match.result.matchIndex);
      if (labelIdx !== -1) {
        const distance = match.result.matchIndex - (labelIdx + labelText.length);
        if (distance >= 0 && distance < 300) {
          match.result.score += 50 - (distance / 300) * 25;
          continue; // Found on same page, skip cross-page check
        }
      }

      // Cross-page check: label on previous page (common in large LPAs, K-1s)
      const prevPageText = pageTextsLower.get(match.pageIdx - 1);
      if (prevPageText && prevPageText.includes(lowerLabel)) {
        match.result.score += 25;
      }
    }
  }

  // Phase 2.5: Page hint scoring — strongly prefer the AI-indicated page
  if (sourcePageHint && allMatches.length > 1) {
    for (const match of allMatches) {
      if (match.pageIdx === sourcePageHint - 1) { // sourcePageHint is 1-indexed
        match.result.score += 200; // Strong boost for AI-indicated page
      } else {
        match.result.score -= 50; // Penalty for wrong page when hint exists
      }
    }
  }

  // Phase 3: Select the best match using context-aware scoring
  const bestResult = selectBestMatch(allMatches.map((m) => m.result));
  if (!bestResult) return { found: false };

  // Find the corresponding PageMatch
  const bestMatch = allMatches.find(
    (m) => m.result.matchIndex === bestResult.matchIndex && m.pageIdx === bestResult.pageIndex
  );
  if (!bestMatch) return { found: false };

  // Phase 4: Position overlay using the EXACT same formula as PDF.js TextLayer
  // PDF.js positions text spans with: pageTransform × textItem.transform → percentage coords
  // This bypasses DOM measurements entirely — coordinates come from the PDF file itself
  const matchStart = bestMatch.result.matchIndex;
  const matchEnd = matchStart + bestMatch.result.matchLength;

  const pageProxy = pageProxies.get(bestMatch.pageIdx);
  if (!pageProxy) {
    console.warn('[pdf-highlight] No page proxy for page', bestMatch.pageIdx);
    return { found: true };
  }

  // Get raw PDF page dimensions (same source as PDF.js TextLayer constructor)
  const unscaledViewport = pageProxy.getViewport({ scale: 1 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawDims = (unscaledViewport as any).rawDims as {
    pageWidth: number; pageHeight: number; pageX: number; pageY: number;
  };
  const { pageWidth: pdfW, pageHeight: pdfH, pageX: pdfX, pageY: pdfY } = rawDims;

  // TextLayer's page transform: flips Y-axis from PDF bottom-left to screen top-left
  // (from pdfjs-dist TextLayer constructor: [1, 0, 0, -1, -pageX, pageY + pageHeight])
  const pageTx = [1, 0, 0, -1, -pdfX, pdfY + pdfH];

  // Collect bounding box in percentage coordinates (same as PDF.js text span positioning)
  let minLeftPct = Infinity, minTopPct = Infinity;
  let maxRightPct = -Infinity, maxBottomPct = -Infinity;

  for (const seg of bestMatch.segments) {
    if (seg.end <= matchStart || seg.start >= matchEnd) continue;
    if (seg.item.width === 0 && seg.item.height === 0) continue;

    // Compose page transform with TextItem's transform (same as PDF.js _appendText)
    const tx = matMul(pageTx, seg.item.transform);
    const fontHeight = Math.hypot(tx[2], tx[3]);

    // Position: tx[4] = left, tx[5] - fontHeight = top (accounts for baseline)
    const left = tx[4];
    const top = tx[5] - fontHeight;
    const width = seg.item.width; // in PDF user-space units
    const height = fontHeight;    // computed from transform scale

    // Convert to percentages relative to page dimensions (same as PDF.js TextLayer)
    const leftPct = 100 * left / pdfW;
    const topPct = 100 * top / pdfH;
    const rightPct = 100 * (left + width) / pdfW;
    const bottomPct = 100 * (top + height) / pdfH;

    minLeftPct = Math.min(minLeftPct, leftPct);
    minTopPct = Math.min(minTopPct, topPct);
    maxRightPct = Math.max(maxRightPct, rightPct);
    maxBottomPct = Math.max(maxBottomPct, bottomPct);
  }

  if (minLeftPct === Infinity) {
    console.warn('[pdf-highlight] No valid TextItem rects for match:', {
      matchText: search.substring(0, 50),
      matchedSegCount: bestMatch.segments.filter(
        (s) => s.end > matchStart && s.start < matchEnd
      ).length,
    });
    return { found: true };
  }

  // Find the .react-pdf__Page element for this page
  const pageElements = container.querySelectorAll('.react-pdf__Page');
  const pageEl = pageElements[bestMatch.pageIdx] as HTMLElement | undefined;
  if (!pageEl) {
    console.warn('[pdf-highlight] Page element not found for index', bestMatch.pageIdx);
    return { found: true };
  }

  // Create overlay div with percentage-based positioning (matches TextLayer span coords)
  const overlay = document.createElement('div');
  overlay.setAttribute('data-highlight', 'true');
  overlay.style.position = 'absolute';
  overlay.style.left = `${minLeftPct - 0.3}%`;
  overlay.style.top = `${minTopPct - 0.3}%`;
  overlay.style.width = `${maxRightPct - minLeftPct + 0.6}%`;
  overlay.style.height = `${maxBottomPct - minTopPct + 0.6}%`;
  overlay.style.backgroundColor = 'rgba(251, 191, 36, 0.35)';
  overlay.style.border = '2px solid rgba(251, 191, 36, 0.85)';
  overlay.style.borderRadius = '3px';
  overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = '10';

  pageEl.style.position = 'relative';
  pageEl.appendChild(overlay);

  return { found: true, firstElement: overlay };
}

export default function PdfPreview({
  fileUrl,
  onLoad,
  onPageChange,
  highlightText,
  highlightLabel,
  highlightSourceText,
  highlightSourcePage,
  onHighlightResult,
}: PdfPreviewProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [textLayersReady, setTextLayersReady] = useState(0);
  const [containerWidth, setContainerWidth] = useState(560);
  const [textLayerFound, setTextLayerFound] = useState<boolean | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  // Store per-page TextContent and PDFPageProxy for highlight positioning
  const pageTextContentRef = useRef<Map<number, TextContent>>(new Map());
  const pageProxyRef = useRef<Map<number, PageProxyLike>>(new Map());

  const handleTextLayerSuccess = useCallback(() => {
    setTextLayersReady((prev) => prev + 1);
  }, []);

  const handleGetTextSuccess = useCallback((pageIndex: number, textContent: TextContent) => {
    pageTextContentRef.current.set(pageIndex, textContent);
  }, []);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handlePageLoadSuccess = useCallback((pageIndex: number, page: any) => {
    pageProxyRef.current.set(pageIndex, page);
  }, []);

  // Measure container width for responsive PDF rendering
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      // Debounce with requestAnimationFrame
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const width = entries[0].contentRect.width;
        // Subtract padding (p-4 = 16px each side = 32px total)
        setContainerWidth(Math.max(280, width - 32));
      });
    });

    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Track which page is currently visible via IntersectionObserver
  useEffect(() => {
    if (!containerRef.current || numPages === 0 || !onPageChange) return;

    const pages = containerRef.current.querySelectorAll('.react-pdf__Page');
    if (pages.length === 0) return;

    const ratios = new Map<Element, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target, entry.intersectionRatio);
        }
        let bestPage: Element | null = null;
        let bestRatio = 0;
        for (const [el, ratio] of ratios) {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestPage = el;
          }
        }
        if (bestPage) {
          const idx = Array.from(pages).indexOf(bestPage);
          if (idx !== -1) onPageChange(idx + 1);
        }
      },
      { root: containerRef.current, threshold: [0, 0.25, 0.5, 0.75, 1] }
    );

    for (const page of pages) observer.observe(page);

    return () => observer.disconnect();
  }, [numPages, onPageChange]);

  // Reset textLayerFound when search changes
  useEffect(() => {
    setTextLayerFound(null);
  }, [highlightText, highlightSourceText]);

  const pageWidth = Math.min(900, containerWidth);

  // Highlight effect — two-tier: try sourceText first, fall back to extracted value
  useEffect(() => {
    clearPdfHighlights(containerRef.current);

    const hasSearch = highlightText?.trim() || highlightSourceText?.trim();
    if (!hasSearch || textLayersReady === 0 || !containerRef.current) {
      if (hasSearch) {
        setTextLayerFound(false);
        // If we have a citation, the callout card serves as "found" (same as image-preview)
        onHighlightResult?.(!!highlightSourceText?.trim());
      }
      return;
    }

    const timer = setTimeout(() => {
      if (!containerRef.current) return;

      const textContents = pageTextContentRef.current;
      const pageProxies = pageProxyRef.current;

      // Tier 1: Try sourceText (AI citation — longer, more unique)
      if (highlightSourceText?.trim()) {
        const result = highlightInPdfTextLayer(
          containerRef.current, highlightSourceText, textContents, pageProxies,
          highlightLabel, highlightSourcePage
        );
        if (result.found) {
          setTextLayerFound(true);
          onHighlightResult?.(true);
          if (result.firstElement) {
            result.firstElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
      }

      // Tier 2: Fall back to extracted value (current behavior)
      if (highlightText?.trim()) {
        const result = highlightInPdfTextLayer(
          containerRef.current, highlightText, textContents, pageProxies,
          highlightLabel, highlightSourcePage
        );
        if (result.found) {
          setTextLayerFound(true);
          onHighlightResult?.(true);
          if (result.firstElement) {
            result.firstElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
      }

      // Both tiers failed — show citation callout card as fallback
      setTextLayerFound(false);

      // If we have a citation, the callout card serves as "found" (same as image-preview)
      if (highlightSourceText?.trim()) {
        onHighlightResult?.(true);
      } else {
        onHighlightResult?.(false);
      }

      // Page-hint scroll fallback: scroll to the AI-indicated page even without text highlight
      if (highlightSourcePage && containerRef.current) {
        const pages = containerRef.current.querySelectorAll('.react-pdf__Page');
        const targetPage = pages[highlightSourcePage - 1];
        if (targetPage) {
          targetPage.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [highlightText, highlightLabel, highlightSourceText, highlightSourcePage, textLayersReady, onHighlightResult]);

  const hasSearch = !!(highlightText?.trim() || highlightSourceText?.trim());

  return (
    <div ref={containerRef} className="overflow-auto h-full bg-brand-light p-4">
      {/* Field info bar — always shown when a highlight search is active */}
      {hasSearch && (highlightLabel || highlightText) && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs mb-3 shrink-0">
          <div className="flex items-start gap-2">
            <svg className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <div className="min-w-0 flex-1">
              {highlightLabel && (
                <span className="font-medium text-amber-800">{highlightLabel}</span>
              )}
              {highlightLabel && highlightText && (
                <span className="text-amber-600 mx-1">:</span>
              )}
              {highlightText && (
                <span className="font-mono text-amber-900">{highlightText}</span>
              )}
              {highlightSourcePage && (
                <span className="text-amber-500 ml-2">(Page {highlightSourcePage})</span>
              )}
            </div>
          </div>
          {highlightSourceText?.trim() && textLayerFound === false && (
            <div className="font-mono text-amber-900/80 bg-amber-100/60 rounded px-2 py-1.5 mt-1.5 leading-relaxed text-[11px]">
              {highlightSourceText}
            </div>
          )}
        </div>
      )}
      <Document
        file={fileUrl}
        onLoadSuccess={({ numPages: n }) => {
          setNumPages(n);
          setTextLayersReady(0);
          pageTextContentRef.current.clear();
          pageProxyRef.current.clear();
          onLoad?.(n);
        }}
        loading={
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand" />
          </div>
        }
        error={
          <PreviewErrorPlaceholder
            icon="pdf"
            title="Unable to Load PDF"
            subtitle="This file may be damaged or in an unsupported format."
          />
        }
      >
        {Array.from({ length: numPages }, (_, i) => (
          <Page
            key={i + 1}
            pageNumber={i + 1}
            width={pageWidth}
            className="mb-4 shadow-sm mx-auto"
            onRenderTextLayerSuccess={handleTextLayerSuccess}
            onGetTextSuccess={(tc) => handleGetTextSuccess(i, tc)}
            onLoadSuccess={(page) => handlePageLoadSuccess(i, page)}
          />
        ))}
      </Document>
    </div>
  );
}
