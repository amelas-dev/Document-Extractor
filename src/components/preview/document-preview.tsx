'use client';

import dynamic from 'next/dynamic';
import ImagePreview from './image-preview';
import TextPreview from './text-preview';

const PdfPreview = dynamic(() => import('./pdf-preview'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand" />
    </div>
  ),
});

const SKELETON_LINE_WIDTHS = [
  'w-3/5', 'w-full', 'w-11/12', 'w-full', 'w-4/5',
  'w-full', 'w-3/4', 'w-full', 'w-11/12', 'w-full',
  'w-2/3', 'w-full', 'w-5/6',
];

export function PreviewErrorPlaceholder({ icon, title, subtitle }: {
  icon: 'pdf' | 'image' | 'file';
  title: string;
  subtitle: string;
}) {
  return (
    <div className="bg-brand-light h-full flex flex-col items-center justify-center p-8">
      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-4">
        {icon === 'pdf' && (
          <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        )}
        {icon === 'image' && (
          <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        )}
        {icon === 'file' && (
          <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        )}
      </div>
      <p className="text-sm font-medium text-brand-gray">{title}</p>
      <p className="text-xs text-gray-400 mt-1 max-w-xs text-center">{subtitle}</p>
    </div>
  );
}

function PreviewSkeleton() {
  return (
    <div className="bg-brand-light h-full flex items-center justify-center p-8">
      <div className="w-full max-w-[400px] h-[85%] bg-white border border-gray-200 rounded-lg p-8 shadow-sm flex flex-col">
        {/* Title bar */}
        <div className="h-4 bg-gray-200 rounded animate-pulse w-3/5 mb-6" />
        {/* Text lines */}
        <div className="space-y-2.5 flex-1">
          {SKELETON_LINE_WIDTHS.map((w, i) => (
            <div
              key={i}
              className={`h-2.5 bg-gray-100 rounded animate-pulse ${w} ${i === 5 ? 'mt-5' : ''}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface DocumentPreviewProps {
  fileUrl?: string;
  fileType?: string;
  fileName?: string;
  rawText?: string;
  onPdfLoad?: (numPages: number) => void;
  onPageChange?: (page: number) => void;
  highlightText?: string | null;
  highlightLabel?: string | null;
  highlightSourceText?: string | null;
  highlightSourcePage?: number | null;
  onHighlightResult?: (found: boolean) => void;
  skeleton?: boolean;
}

export default function DocumentPreview({
  fileUrl,
  fileType,
  fileName,
  rawText,
  onPdfLoad,
  onPageChange,
  highlightText,
  highlightLabel,
  highlightSourceText,
  highlightSourcePage,
  onHighlightResult,
  skeleton,
}: DocumentPreviewProps) {
  if (skeleton || !fileUrl || !fileType) {
    return <PreviewSkeleton />;
  }

  const ext = fileType.toLowerCase();

  if (ext === 'pdf') {
    return (
      <PdfPreview
        fileUrl={fileUrl}
        onLoad={onPdfLoad}
        onPageChange={onPageChange}
        highlightText={highlightText}
        highlightLabel={highlightLabel}
        highlightSourceText={highlightSourceText}
        highlightSourcePage={highlightSourcePage}
        onHighlightResult={onHighlightResult}
      />
    );
  }

  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    return (
      <ImagePreview
        fileUrl={fileUrl}
        fileName={fileName || 'image'}
        highlightText={highlightText}
        highlightSourceText={highlightSourceText}
        onHighlightResult={onHighlightResult}
      />
    );
  }

  if (['docx', 'xlsx', 'xls'].includes(ext)) {
    if (rawText) {
      return (
        <TextPreview
          text={rawText}
          fileName={fileName || 'document'}
          highlightText={highlightText}
          highlightLabel={highlightLabel}
          highlightSourceText={highlightSourceText}
          onHighlightResult={onHighlightResult}
        />
      );
    }
    return (
      <PreviewErrorPlaceholder
        icon="file"
        title="Preview Not Available"
        subtitle="Unable to extract text content from this document."
      />
    );
  }

  return (
    <PreviewErrorPlaceholder
      icon="file"
      title="Preview Not Available"
      subtitle="This file type doesn't support preview. Supported formats: PDF, images, Word, and Excel."
    />
  );
}
