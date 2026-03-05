'use client';

import { useState, useEffect, useCallback } from 'react';
import DocumentPreview from '../preview/document-preview';
import DataTable from './data-table';
import ExpenseAudit from './expense-audit';
import CsvExportButton from '../csv-export-button';
import { DocumentRecord, HighlightRequest, DOCUMENT_FIELDS, ExpenseReportExtraction } from '@/lib/types/documents';
import ExtractionProgress from './extraction-progress';
import { generateGroupCsv, downloadCsv, GroupCsvItem } from '@/lib/csv';

interface SideBySideProps {
  document: DocumentRecord | null;
  onFieldChange: (fieldKey: string, value: string) => void;
  onTransactionChange: (txIndex: number, field: string, value: string) => void;
  onLimitedPartnerChange?: (lpIndex: number, field: string, value: string) => void;
  onRetry?: (docId: string) => void;
  onRemove?: (docId: string) => void;
  onRetryCitations?: (docId: string) => void;
  onMarkReviewed?: (docId: string) => void;
  isPaused?: boolean;
  pauseSecondsLeft?: number;
  maxRetries?: number;
  fieldLabels?: Record<string, string>;
  documentFields?: Record<string, string[]>;
  groupName?: string | null;
  groupDocuments?: GroupCsvItem[] | null;
  onAuditOverrideChange?: (lineIndex: number, status: 'approved' | 'rejected' | null) => void;
  onShowUndoToast?: (message: string, undoFn: () => void) => void;
  onEditTriggerReady?: (trigger: (() => void) | null) => void;
}

export default function SideBySide({
  document: doc,
  onFieldChange,
  onTransactionChange,
  onLimitedPartnerChange,
  onRetry,
  onRemove,
  onRetryCitations,
  onMarkReviewed,
  isPaused,
  pauseSecondsLeft,
  maxRetries = 5,
  fieldLabels,
  documentFields,
  groupName,
  groupDocuments,
  onAuditOverrideChange,
  onShowUndoToast,
  onEditTriggerReady,
}: SideBySideProps) {
  const [pdfPages, setPdfPages] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [highlightRequest, setHighlightRequest] = useState<HighlightRequest | null>(null);
  const [highlightFound, setHighlightFound] = useState<boolean | null>(null);

  // Clear highlight and reset page when document changes
  useEffect(() => {
    setHighlightRequest(null);
    setHighlightFound(null);
    setCurrentPage(1);
  }, [doc?.id]);

  const handleHighlightResult = useCallback((found: boolean) => {
    setHighlightFound(found);
  }, []);

  const clearHighlight = useCallback(() => {
    setHighlightRequest(null);
    setHighlightFound(null);
  }, []);

  // Toggle: re-clicking the same field's magnifying glass clears the highlight
  const handleHighlightRequest = useCallback((req: HighlightRequest) => {
    setHighlightRequest((prev) => {
      if (prev && prev.source === req.source && prev.fieldKey === req.fieldKey) {
        if (req.source === 'field') return null;
        if (req.source === 'transaction' && prev.txIndex === req.txIndex && prev.txField === req.txField) return null;
        if (req.source === 'limitedPartner' && prev.lpIndex === req.lpIndex && prev.lpField === req.lpField) return null;
      }
      return req;
    });
    setHighlightFound(null);
  }, []);

  const isComplete = !!((doc?.status === 'complete' || doc?.status === 'needs-review') && doc.extractedData && doc.documentType);
  const isShowingData = isComplete;
  const isNeedsReview = doc?.status === 'needs-review';
  const isProcessing = doc?.status === 'extracting' || doc?.status === 'queued' || doc?.status === 'rate-limited' || doc?.status === 'phase1';
  const isError = doc?.status === 'error';
  const isEmpty = !doc;

  const resolvedDocFields = documentFields ?? DOCUMENT_FIELDS;
  const fieldCount = isShowingData && doc.documentType
    ? (resolvedDocFields[doc.documentType]?.length ?? 0)
    : 0;
  const showRealPreview = !isEmpty && doc.fileUrl;

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0 border border-gray-200 rounded-xl overflow-hidden bg-white">
      {/* Left: Document Preview */}
      <div className="lg:w-1/2 w-full h-[45%] sm:h-1/2 lg:h-full border-b lg:border-b-0 lg:border-r border-gray-200 overflow-hidden flex flex-col">
        <div className="px-4 py-2.5 bg-brand-light border-b border-gray-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {doc ? (
              <span className="text-xs font-medium text-brand-gray truncate">
                {doc.fileName}
              </span>
            ) : (
              <div className="h-3.5 w-32 bg-gray-200 rounded animate-pulse" />
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Highlight status pill */}
            {highlightRequest && highlightFound === true && (
              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[10px] font-medium px-2 py-0.5 rounded-full">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span className="max-w-[100px] truncate">{highlightRequest.searchText}</span>
                <button
                  onClick={clearHighlight}
                  className="ml-0.5 hover:text-amber-950 transition-colors"
                  aria-label="Clear highlight"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </span>
            )}
            {highlightRequest && highlightFound === false && (
              <span className="inline-flex items-center gap-1 bg-red-50 text-red-600 text-[10px] font-medium px-2 py-0.5 rounded-full">
                <span className="max-w-[180px] truncate">
                  {highlightRequest.fieldLabel
                    ? `${highlightRequest.fieldLabel}: not found`
                    : 'Not found in preview'}
                </span>
                <button
                  onClick={clearHighlight}
                  className="ml-0.5 hover:text-red-800 transition-colors"
                  aria-label="Clear highlight"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </span>
            )}
            {pdfPages && doc && (
              <span className="text-xs text-gray-400">
                Page {currentPage} of {pdfPages}
              </span>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          {showRealPreview ? (
            <DocumentPreview
              fileUrl={doc.fileUrl}
              fileType={doc.fileType}
              fileName={doc.fileName}
              rawText={doc.rawText}
              onPdfLoad={doc.fileType === 'pdf' ? setPdfPages : undefined}
              onPageChange={doc.fileType === 'pdf' ? setCurrentPage : undefined}
              highlightText={highlightRequest?.searchText ?? null}
              highlightLabel={highlightRequest?.fieldLabel ?? null}
              highlightSourceText={highlightRequest?.sourceText ?? null}
              highlightSourcePage={highlightRequest?.sourcePage ?? null}
              onHighlightResult={handleHighlightResult}
            />
          ) : isEmpty ? (
            <div className="bg-brand-light h-full flex flex-col items-center justify-center p-8 text-center">
              <svg className="w-12 h-12 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="text-sm font-medium text-gray-500">No document selected</p>
              <p className="text-xs text-gray-400 mt-1">Drop files anywhere or click Add Document(s) to get started</p>
            </div>
          ) : (
            <DocumentPreview skeleton />
          )}
        </div>
      </div>

      {/* Right: Extracted Data */}
      <div className="lg:w-1/2 w-full h-[55%] sm:h-1/2 lg:h-full overflow-hidden flex flex-col">
        <div className="px-4 py-2.5 bg-brand-light border-b border-gray-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-brand-gray">
              Extracted Data
            </span>
            {isShowingData && (
              <span className="text-[10px] font-medium text-gray-400 bg-gray-200/60 px-1.5 py-0.5 rounded">
                {fieldCount} fields
              </span>
            )}
            {isComplete && doc.citationsStatus === 'pending' && (
              <span className="inline-flex items-center gap-1 bg-gray-50 text-gray-400 text-[10px] font-medium px-2 py-0.5 rounded-full">
                Citations queued...
              </span>
            )}
            {isComplete && doc.citationsStatus === 'loading' && (
              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-600 text-[10px] font-medium px-2 py-0.5 rounded-full">
                <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Loading citations...
              </span>
            )}
            {isComplete && doc.citationsStatus === 'error' && (
              <span className="inline-flex items-center gap-1 bg-red-50 text-red-500 text-[10px] font-medium px-2 py-0.5 rounded-full">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Citations unavailable
                {onRetryCitations && (
                  <button
                    onClick={() => onRetryCitations(doc.id)}
                    className="ml-1 underline hover:text-red-700 transition-colors"
                  >
                    Retry
                  </button>
                )}
              </span>
            )}
            {isNeedsReview && doc && (
              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-[10px] font-medium px-2 py-0.5 rounded-full">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Needs Review
                ({doc.validationIssues?.filter(i => i.severity === 'error').length ?? 0} errors)
                {onMarkReviewed && (
                  <button
                    onClick={() => onMarkReviewed(doc.id)}
                    className="ml-1 underline hover:text-amber-900 transition-colors"
                  >
                    Mark Reviewed
                  </button>
                )}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isComplete && groupDocuments && groupDocuments.length > 1 && groupName && (
              <button
                onClick={() => {
                  const csv = generateGroupCsv(groupDocuments, fieldLabels, documentFields);
                  downloadCsv(csv, `${groupName}_all_extracted.csv`);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-brand bg-brand/5 border border-brand/20 rounded-lg hover:bg-brand/10 transition-colors"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
                Export Group
              </button>
            )}
            {isComplete && doc.extractedData && doc.documentType && (
              <CsvExportButton
                data={doc.extractedData}
                documentType={doc.documentType}
                fileName={doc.fileName}
                fieldLabels={fieldLabels}
                documentFields={documentFields}
              />
            )}
          </div>
        </div>

        {/* Content area — relative for overlay positioning */}
        <div className="flex-1 overflow-auto relative">
          {isShowingData && doc.documentType === 'expense-report' ? (
            <ExpenseAudit
              data={doc.extractedData as ExpenseReportExtraction}
              onHighlightRequest={handleHighlightRequest}
              activeHighlight={highlightRequest}
              auditOverrides={doc.auditOverrides}
              onOverrideChange={onAuditOverrideChange}
            />
          ) : isShowingData ? (
            <DataTable
              data={doc.extractedData}
              documentType={doc.documentType}
              onFieldChange={onFieldChange}
              onTransactionChange={onTransactionChange}
              onHighlightRequest={handleHighlightRequest}
              activeHighlight={highlightRequest}
              fieldLabels={fieldLabels}
              documentFields={documentFields}
              citations={doc.citations}
              transactionCitations={doc.transactionCitations}
              limitedPartnerCitations={doc.limitedPartnerCitations}
              onLimitedPartnerChange={onLimitedPartnerChange}
              citationsLoading={doc.citationsStatus === 'loading' || doc.citationsStatus === 'pending'}
              validationIssues={doc.validationIssues}
              fieldSources={doc.fieldSources}
              fieldConfidence={doc.fieldConfidence}
              aiPending={doc.aiStatus === 'loading' || doc.aiStatus === 'pending'}
              revealKey={`${doc.id}-${doc.status}`}
              onShowUndoToast={onShowUndoToast}
              onEditTriggerReady={onEditTriggerReady}
            />
          ) : isEmpty ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <p className="text-sm text-gray-400">Extracted data will appear here</p>
            </div>
          ) : (
            <DataTable skeleton />
          )}

          {/* Extracting overlay */}
          {(doc?.status === 'extracting' || doc?.status === 'phase1') && (
            <div className="absolute inset-0 bg-white/95 backdrop-blur-sm z-10">
              <ExtractionProgress
                fileName={doc.fileName}
                startedAt={doc.extractionStartedAt || Date.now()}
                completedSteps={doc.progressSteps || []}
                activeStepLabel={doc.progressStage}
              />
            </div>
          )}

          {/* Queued overlay */}
          {doc?.status === 'queued' && (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-10">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-sm text-gray-600">Queued for processing</p>
              <p className="text-xs text-gray-400 mt-1">Waiting for other documents to finish</p>
            </div>
          )}

          {/* Rate-limited overlay */}
          {doc?.status === 'rate-limited' && (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-10">
              <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-brand-gray">Waiting to Retry</p>
              <p className="text-xs text-gray-500 mt-1">API rate limit reached — will retry automatically</p>
              {doc.retryCount != null && doc.retryCount > 0 && (
                <p className="text-xs text-amber-600 mt-2">Attempt {doc.retryCount} of {maxRetries}</p>
              )}
              {isPaused && pauseSecondsLeft != null && pauseSecondsLeft > 0 && (
                <p className="text-xs text-gray-400 mt-1">Resuming in {pauseSecondsLeft}s</p>
              )}
            </div>
          )}

          {/* Error overlay */}
          {isError && doc && (() => {
            const isServiceRefresh = doc.error?.startsWith('[SERVICE_REFRESH]');
            const displayError = isServiceRefresh
              ? doc.error!.replace('[SERVICE_REFRESH] ', '')
              : doc.error;
            return (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center z-10">
                {isServiceRefresh ? (
                  <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center mb-4">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center mb-4">
                    <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                )}
                <p className="text-sm font-medium text-brand-gray">
                  {isServiceRefresh ? 'Service Temporarily Unavailable' : 'Extraction Failed'}
                </p>
                <p className="text-xs text-gray-500 mt-1 max-w-md text-center break-words">{displayError}</p>
                {!isServiceRefresh && doc.retryCount != null && doc.retryCount > 0 && (
                  <p className="text-xs text-gray-400 mt-1">
                    Failed after {doc.retryCount} attempt{doc.retryCount > 1 ? 's' : ''}
                  </p>
                )}
                <div className="mt-4 flex items-center gap-3">
                  {onRetry && !isServiceRefresh && (
                    <button
                      onClick={() => onRetry(doc.id)}
                      className="px-4 py-2 text-xs font-medium text-white bg-brand-gray rounded-lg hover:bg-brand-gray/80 transition-colors"
                    >
                      Retry
                    </button>
                  )}
                  {onRemove && (
                    <button
                      onClick={() => onRemove(doc.id)}
                      className="px-4 py-2 text-xs font-medium text-brand-gray/80 bg-white border border-gray-300 rounded-lg hover:bg-brand-light transition-colors"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
