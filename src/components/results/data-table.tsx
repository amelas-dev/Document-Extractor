'use client';

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  DocumentType,
  ExtractionResult,
  BankStatementExtraction,
  LoanStatementExtraction,
  LpaExtraction,
  Transaction,
  LimitedPartner,
  HighlightRequest,
  FieldCitation,
  CitationMap,
  TransactionCitations,
  LimitedPartnerCitations,
  ValidationIssue,
  FIELD_LABELS,
  DOCUMENT_FIELDS,
} from '@/lib/types/documents';

const SKELETON_FIELD_WIDTHS = ['w-24', 'w-32', 'w-20', 'w-28', 'w-36', 'w-24', 'w-32', 'w-20'];
const SKELETON_VALUE_WIDTHS = ['w-40', 'w-56', 'w-32', 'w-48', 'w-44', 'w-36', 'w-52', 'w-28'];

const TX_FIELD_LABELS: Record<string, string> = {
  date: 'Date',
  description: 'Description',
  amount: 'Amount',
  type: 'Type',
  balance: 'Balance',
};
const TX_FIELDS = ['date', 'description', 'amount', 'type', 'balance'];

const LP_FIELD_LABELS: Record<string, string> = {
  lpName: 'LP Name',
  lpAddress: 'Address',
  lpCapitalCommitment: 'Capital Commitment',
  lpUnpaidCapitalCommitment: 'Unpaid Commitment',
  lpPercentageInterest: '% Interest',
  lpIsErisa: 'ERISA',
  lpIsTaxExempt: 'Tax Exempt',
  lpIsNonUs: 'Non-US',
  lpUbtiBlockerElection: 'UBTI Blocker',
  lpEciBlockerElection: 'ECI Blocker',
  lpIsGovernmentPlan: 'Gov Plan',
  lpIsBhcPartner: 'BHC Partner',
  lpIsAffiliatedInvestor: 'Affiliated',
};
const LP_FIELDS = [
  'lpName', 'lpAddress', 'lpCapitalCommitment', 'lpUnpaidCapitalCommitment',
  'lpPercentageInterest', 'lpIsErisa', 'lpIsTaxExempt', 'lpIsNonUs',
  'lpUbtiBlockerElection', 'lpEciBlockerElection', 'lpIsGovernmentPlan',
  'lpIsBhcPartner', 'lpIsAffiliatedInvestor',
];

/* ---------- Memoized row components ---------- */

interface FieldRowProps {
  fieldKey: string;
  value: string;
  label: string;
  isEditing: boolean;
  isActiveHighlight: boolean;
  citation?: FieldCitation | null;
  citationsLoading?: boolean;
  validationIssue?: ValidationIssue | null;
  fieldSource?: 'deterministic' | 'ai';
  confidence?: number;
  aiPending?: boolean;
  rowIndex?: number;
  isSaved?: boolean;
  onFieldChange?: (fieldKey: string, value: string) => void;
  onHighlightRequest?: (req: HighlightRequest) => void;
  onStartEdit: (key: string) => void;
  onStopEdit: (cancelled?: boolean) => void;
}

/** Confidence indicator dot: green >0.9, yellow 0.7-0.9, orange <0.7 */
function ConfidenceDot({ confidence, aiPending }: { confidence?: number; aiPending?: boolean }) {
  if (aiPending) {
    return (
      <span
        className="flex-shrink-0 w-2 h-2 rounded-full bg-blue-300 animate-pulse"
        title="AI refining..."
      />
    );
  }
  if (confidence === undefined) return null;
  const color = confidence >= 0.9
    ? 'bg-emerald-400'
    : confidence >= 0.7
    ? 'bg-amber-400'
    : 'bg-orange-400';
  return (
    <span
      className={`flex-shrink-0 w-2 h-2 rounded-full ${color}`}
      title={`Confidence: ${Math.round(confidence * 100)}%`}
    />
  );
}

const FieldRow = React.memo(function FieldRow({
  fieldKey,
  value,
  label,
  isEditing,
  isActiveHighlight,
  citation,
  citationsLoading,
  validationIssue,
  fieldSource,
  confidence,
  aiPending,
  rowIndex,
  isSaved,
  onFieldChange,
  onHighlightRequest,
  onStartEdit,
  onStopEdit,
}: FieldRowProps) {
  const isError = validationIssue?.severity === 'error';
  const isWarning = validationIssue?.severity === 'warning';
  const delay = rowIndex !== undefined ? Math.min(rowIndex, 40) * 30 : 0;

  return (
    <tr
      className={`border-b hover:bg-brand-light/50 animate-[field-reveal_0.3s_ease-out_both] ${
        isError ? 'border-red-200 bg-red-50/30' : isWarning ? 'border-amber-200 bg-amber-50/20' : 'border-gray-100'
      }`}
      style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
    >
      <td className="px-3 sm:px-4 py-3.5 text-gray-500 font-medium text-xs">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {fieldSource === 'deterministic' && (
              <ConfidenceDot confidence={confidence} aiPending={aiPending} />
            )}
            <span className="truncate">{label}</span>
            {isError && (
              <span
                className="flex-shrink-0 inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-100 text-red-600"
                title={validationIssue.message}
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </span>
            )}
            {isWarning && (
              <span
                className="flex-shrink-0 inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-100 text-amber-600"
                title={validationIssue.message}
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01" />
                </svg>
              </span>
            )}
          </div>
          {value && onHighlightRequest && !citationsLoading && (
            <button
              onClick={() =>
                onHighlightRequest({
                  searchText: value,
                  fieldKey,
                  fieldLabel: label,
                  source: 'field',
                  sourceText: citation?.sourceText,
                  sourcePage: citation?.sourcePage,
                })
              }
              className={`flex-shrink-0 p-1 rounded transition-colors ${
                isActiveHighlight
                  ? 'text-amber-600 bg-amber-100'
                  : 'text-gray-300 hover:text-brand hover:bg-brand/10'
              }`}
              title="Locate in document"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
          )}
          {value && citationsLoading && (
            <span className="flex-shrink-0 p-1" title="Loading citations...">
              <span className="w-3.5 h-3.5 block rounded-full bg-gray-200 animate-pulse" />
            </span>
          )}
        </div>
      </td>
      <td className="px-3 sm:px-4 py-3.5">
        {isEditing ? (
          <input
            autoFocus
            type="text"
            value={value}
            onChange={(e) => onFieldChange?.(fieldKey, e.target.value)}
            onBlur={() => onStopEdit()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onStopEdit();
              if (e.key === 'Escape') onStopEdit(true);
            }}
            className="w-full px-2 py-1 text-sm font-mono border border-brand/60 rounded focus:outline-none focus:ring-2 focus:ring-brand/50"
          />
        ) : (
          <div
            onClick={() => onStartEdit(fieldKey)}
            className={`cursor-pointer px-2 py-2 sm:py-1 rounded text-brand-gray font-mono text-sm min-h-[28px] transition-colors ${
              isActiveHighlight
                ? 'bg-amber-100/50 ring-1 ring-amber-300'
                : 'hover:bg-brand-light'
            }`}
            title="Click to edit"
          >
            <span className="flex items-center gap-1.5">
              <span className="flex-1 truncate">
                {value || (aiPending ? (
                  <span className="inline-block w-24 h-3.5 bg-gray-200/60 rounded animate-pulse" />
                ) : (
                  <span className="text-gray-300 italic font-sans">Empty</span>
                ))}
              </span>
              {isSaved && (
                <span className="shrink-0 text-[10px] text-emerald-500 font-medium animate-[step-enter_0.2s_ease-out]">
                  Saved
                </span>
              )}
            </span>
          </div>
        )}
      </td>
    </tr>
  );
});

interface TransactionFieldRowProps {
  txIdx: number;
  txField: string;
  txValue: string;
  fieldLabel: string;
  rowKey: string;
  isEditing: boolean;
  isActiveHighlight: boolean;
  txCitation?: FieldCitation | null;
  citationsLoading?: boolean;
  rowIndex?: number;
  isSaved?: boolean;
  onTransactionChange?: (txIndex: number, field: string, value: string) => void;
  onHighlightRequest?: (req: HighlightRequest) => void;
  onStartEdit: (key: string) => void;
  onStopEdit: (cancelled?: boolean) => void;
}

const TransactionFieldRow = React.memo(function TransactionFieldRow({
  txIdx,
  txField,
  txValue,
  fieldLabel,
  rowKey,
  isEditing,
  isActiveHighlight,
  txCitation,
  citationsLoading,
  rowIndex,
  isSaved,
  onTransactionChange,
  onHighlightRequest,
  onStartEdit,
  onStopEdit,
}: TransactionFieldRowProps) {
  const showLocate = txValue && onHighlightRequest && !citationsLoading;
  const delay = rowIndex !== undefined ? Math.min(rowIndex, 40) * 30 : 0;

  return (
    <tr
      className="border-b border-gray-100 hover:bg-brand-light/50 animate-[field-reveal_0.3s_ease-out_both]"
      style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
    >
      <td className="px-3 sm:px-4 py-3.5 text-gray-500 font-medium text-xs">
        <div className="flex items-center justify-between gap-1">
          <span>{fieldLabel}</span>
          {showLocate && (
            <button
              onClick={() =>
                onHighlightRequest({
                  searchText: txValue,
                  fieldKey: txField,
                  fieldLabel: fieldLabel,
                  source: 'transaction',
                  txIndex: txIdx,
                  txField: txField,
                  sourceText: txCitation?.sourceText,
                  sourcePage: txCitation?.sourcePage,
                })
              }
              className={`flex-shrink-0 p-1 rounded transition-colors ${
                isActiveHighlight
                  ? 'text-amber-600 bg-amber-100'
                  : 'text-gray-300 hover:text-brand hover:bg-brand/10'
              }`}
              title="Locate in document"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
          )}
          {txValue && citationsLoading && (
            <span className="flex-shrink-0 p-1" title="Loading citations...">
              <span className="w-3.5 h-3.5 block rounded-full bg-gray-200 animate-pulse" />
            </span>
          )}
        </div>
      </td>
      <td className="px-3 sm:px-4 py-3.5">
        {isEditing ? (
          <input
            autoFocus
            type="text"
            value={txValue}
            onChange={(e) => onTransactionChange?.(txIdx, txField, e.target.value)}
            onBlur={() => onStopEdit()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onStopEdit();
              if (e.key === 'Escape') onStopEdit(true);
            }}
            className="w-full px-2 py-1 text-sm font-mono border border-brand/60 rounded focus:outline-none focus:ring-2 focus:ring-brand/50"
          />
        ) : (
          <div
            onClick={() => onStartEdit(rowKey)}
            className={`cursor-pointer px-2 py-2 sm:py-1 rounded text-brand-gray font-mono text-sm min-h-[28px] transition-colors ${
              isActiveHighlight
                ? 'bg-amber-100/50 ring-1 ring-amber-300'
                : 'hover:bg-brand-light'
            }`}
            title="Click to edit"
          >
            <span className="flex items-center gap-1.5">
              <span className="flex-1 truncate">
                {txValue || <span className="text-gray-300 italic font-sans">Empty</span>}
              </span>
              {isSaved && (
                <span className="shrink-0 text-[10px] text-emerald-500 font-medium animate-[step-enter_0.2s_ease-out]">
                  Saved
                </span>
              )}
            </span>
          </div>
        )}
      </td>
    </tr>
  );
});

/* ---------- DataTable ---------- */

interface DataTableProps {
  data?: ExtractionResult | null;
  documentType?: DocumentType | null;
  onFieldChange?: (fieldKey: string, value: string) => void;
  onTransactionChange?: (txIndex: number, field: string, value: string) => void;
  onHighlightRequest?: (req: HighlightRequest) => void;
  activeHighlight?: HighlightRequest | null;
  skeleton?: boolean;
  fieldLabels?: Record<string, string>;
  documentFields?: Record<string, string[]>;
  citations?: CitationMap | null;
  transactionCitations?: TransactionCitations[] | null;
  limitedPartnerCitations?: LimitedPartnerCitations[] | null;
  onLimitedPartnerChange?: (lpIndex: number, field: string, value: string) => void;
  citationsLoading?: boolean;
  validationIssues?: ValidationIssue[];
  fieldSources?: Record<string, 'deterministic' | 'ai'>;
  fieldConfidence?: Record<string, number>;
  aiPending?: boolean;
  revealKey?: string;
  onShowUndoToast?: (message: string, undoFn: () => void) => void;
  onEditTriggerReady?: (trigger: (() => void) | null) => void;
}

function SkeletonRows() {
  return (
    <tbody>
      {SKELETON_FIELD_WIDTHS.map((fw, i) => (
        <tr key={i} className="border-b border-gray-100">
          <td className="px-3 sm:px-4 py-3.5">
            <div className={`${fw} h-3.5 bg-gray-200 rounded animate-pulse`} />
          </td>
          <td className="px-3 sm:px-4 py-3.5">
            <div className={`${SKELETON_VALUE_WIDTHS[i]} h-3.5 bg-gray-100 rounded animate-pulse`} />
          </td>
        </tr>
      ))}
    </tbody>
  );
}

export default function DataTable({
  data,
  documentType,
  onFieldChange,
  onTransactionChange,
  onHighlightRequest,
  activeHighlight,
  skeleton,
  fieldLabels: fieldLabelsOverride,
  documentFields: documentFieldsOverride,
  citations,
  transactionCitations,
  limitedPartnerCitations,
  onLimitedPartnerChange,
  citationsLoading,
  validationIssues,
  fieldSources,
  fieldConfidence,
  aiPending,
  revealKey,
  onShowUndoToast,
  onEditTriggerReady,
}: DataTableProps) {
  const [editingField, setEditingField] = useState<string | null>(null);
  const [savedField, setSavedField] = useState<string | null>(null);
  const originalValueRef = useRef<string>('');
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleStartEdit = useCallback((key: string) => {
    // Capture the current value before editing starts
    const record = data ? (data as unknown as Record<string, unknown>) : {};
    // For transaction/LP rows, the key is like "tx-0-date" or "lp-1-lpName"
    let currentValue = '';
    if (key.startsWith('tx-') || key.startsWith('lp-')) {
      // Handled separately — we'll set originalValueRef from the txValue/lpValue passed in
      // The value is already passed through props; capture it from the DOM element
    } else {
      currentValue = String(record[key] ?? '');
    }
    originalValueRef.current = currentValue;
    setEditingField(key);
  }, [data]);

  const handleStopEdit = useCallback((cancelled?: boolean) => {
    if (cancelled) {
      // Revert to original value
      if (editingField) {
        if (editingField.startsWith('tx-')) {
          const parts = editingField.split('-');
          const txIdx = parseInt(parts[1]);
          const txField = parts.slice(2).join('-');
          onTransactionChange?.(txIdx, txField, originalValueRef.current);
        } else if (editingField.startsWith('lp-')) {
          const parts = editingField.split('-');
          const lpIdx = parseInt(parts[1]);
          const lpField = parts.slice(2).join('-');
          onLimitedPartnerChange?.(lpIdx, lpField, originalValueRef.current);
        } else {
          onFieldChange?.(editingField, originalValueRef.current);
        }
      }
      setEditingField(null);
      return;
    }

    // Auto-save: check if value changed and show undo toast
    if (editingField && data) {
      const record = data as unknown as Record<string, unknown>;
      let newValue = '';
      let fieldLabel = editingField;

      if (editingField.startsWith('tx-') || editingField.startsWith('lp-')) {
        // For tx/lp rows, the value is already updated via onChange
        // We just need the label for the toast
        fieldLabel = editingField;
      } else {
        newValue = String(record[editingField] ?? '');
        const labels = fieldLabelsOverride ?? FIELD_LABELS;
        fieldLabel = labels[editingField] || editingField;
      }

      const oldValue = originalValueRef.current;
      const changed = editingField.startsWith('tx-') || editingField.startsWith('lp-')
        ? true // Always show for tx/lp since we can't easily compare
        : newValue !== oldValue;

      if (changed && onShowUndoToast) {
        const fKey = editingField;
        // Show inline saved indicator
        setSavedField(fKey);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => setSavedField(null), 1500);

        // Fire undo toast
        onShowUndoToast(
          `${fieldLabel} updated`,
          () => {
            if (fKey.startsWith('tx-')) {
              const parts = fKey.split('-');
              const txIdx = parseInt(parts[1]);
              const txField = parts.slice(2).join('-');
              onTransactionChange?.(txIdx, txField, oldValue);
            } else if (fKey.startsWith('lp-')) {
              const parts = fKey.split('-');
              const lpIdx = parseInt(parts[1]);
              const lpField = parts.slice(2).join('-');
              onLimitedPartnerChange?.(lpIdx, lpField, oldValue);
            } else {
              onFieldChange?.(fKey, oldValue);
            }
          }
        );
      }
    }

    setEditingField(null);
  }, [editingField, data, fieldLabelsOverride, onFieldChange, onTransactionChange, onLimitedPartnerChange, onShowUndoToast]);

  // Build a map of field key → validation issue for O(1) lookup per row
  const validationMap = useMemo(() => {
    if (!validationIssues || validationIssues.length === 0) return {};
    const map: Record<string, ValidationIssue> = {};
    for (const issue of validationIssues) {
      // Keep the most severe issue per field (error > warning)
      if (!map[issue.field] || (issue.severity === 'error' && map[issue.field].severity === 'warning')) {
        map[issue.field] = issue;
      }
    }
    return map;
  }, [validationIssues]);

  const isSkeleton = skeleton || !data || !documentType;

  const fields = useMemo(
    () => documentType
      ? (documentFieldsOverride?.[documentType] ?? DOCUMENT_FIELDS[documentType])
      : [],
    [documentType, documentFieldsOverride]
  );

  const resolvedLabels = fieldLabelsOverride ?? FIELD_LABELS;
  const record = data ? (data as unknown as Record<string, unknown>) : {};

  // Get transactions if applicable
  const hasTransactions = !isSkeleton &&
    (documentType === 'bank-statement' || documentType === 'loan-statement');
  const transactions: Transaction[] = hasTransactions
    ? (documentType === 'loan-statement'
        ? (data as LoanStatementExtraction).transactions
        : (data as BankStatementExtraction).transactions) || []
    : [];
  const txSectionLabel = documentType === 'loan-statement'
    ? 'Activity Since Last Statement'
    : 'Transactions';

  // Get limited partners if applicable
  const hasLimitedPartners = !isSkeleton && documentType === 'lpa';
  const limitedPartners: LimitedPartner[] = hasLimitedPartners
    ? (data as LpaExtraction).limitedPartners || []
    : [];

  // Expose a trigger for keyboard shortcut "e" to start editing first field
  useEffect(() => {
    if (!onEditTriggerReady) return;
    if (fields.length > 0 && !isSkeleton) {
      onEditTriggerReady(() => handleStartEdit(fields[0]));
    } else {
      onEditTriggerReady(null);
    }
    return () => onEditTriggerReady(null);
  }, [fields, isSkeleton, onEditTriggerReady, handleStartEdit]);

  // Capture original value for tx/lp rows when editing starts
  useEffect(() => {
    if (!editingField) return;
    if (editingField.startsWith('tx-')) {
      const parts = editingField.split('-');
      const txIdx = parseInt(parts[1]);
      const txField = parts.slice(2).join('-');
      const txData = hasTransactions ? transactions[txIdx] : null;
      if (txData) {
        originalValueRef.current = String((txData as unknown as Record<string, unknown>)[txField] ?? '');
      }
    } else if (editingField.startsWith('lp-')) {
      const parts = editingField.split('-');
      const lpIdx = parseInt(parts[1]);
      const lpField = parts.slice(2).join('-');
      const lpData = hasLimitedPartners ? limitedPartners[lpIdx] : null;
      if (lpData) {
        originalValueRef.current = String((lpData as unknown as Record<string, unknown>)[lpField] ?? '');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingField]);

  return (
    <div className="h-full overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10">
          <tr>
            <th className="text-left px-3 sm:px-4 py-3 text-[10px] font-semibold text-gray-400 uppercase tracking-wider border-b border-gray-200 w-2/5 bg-[#f7f7f7]">
              Field
            </th>
            <th className="text-left px-3 sm:px-4 py-3 text-[10px] font-semibold text-gray-400 uppercase tracking-wider border-b border-gray-200 bg-[#f7f7f7]">
              Value
            </th>
          </tr>
        </thead>

        {isSkeleton ? (
          <SkeletonRows />
        ) : (
          <tbody key={revealKey || 'default'}>
            {/* Main field rows */}
            {fields.map((key, idx) => {
              const value = String(record[key] ?? '');
              const isActiveHighlight =
                activeHighlight?.source === 'field' && activeHighlight?.fieldKey === key;

              return (
                <FieldRow
                  key={key}
                  fieldKey={key}
                  value={value}
                  label={resolvedLabels[key] || key}
                  isEditing={editingField === key}
                  isActiveHighlight={isActiveHighlight}
                  citation={citations?.[key]}
                  citationsLoading={citationsLoading}
                  validationIssue={validationMap[key] || null}
                  fieldSource={fieldSources?.[key]}
                  confidence={fieldConfidence?.[key]}
                  aiPending={aiPending && !fieldSources?.[key]}
                  rowIndex={idx}
                  isSaved={savedField === key}
                  onFieldChange={onFieldChange}
                  onHighlightRequest={onHighlightRequest}
                  onStartEdit={handleStartEdit}
                  onStopEdit={handleStopEdit}
                />
              );
            })}

            {/* Transaction rows (merged into same table) */}
            {hasTransactions && transactions.length > 0 && (
              <>
                {/* Section header */}
                <tr>
                  <td
                    colSpan={2}
                    className="px-3 sm:px-4 py-2.5 text-[10px] font-semibold text-brand-gray/60 uppercase tracking-wider bg-brand-light border-y border-gray-200"
                  >
                    {txSectionLabel} ({transactions.length})
                  </td>
                </tr>

                {/* Transaction field rows */}
                {transactions.map((tx, txIdx) =>
                  TX_FIELDS.map((txField, txFieldIdx) => {
                    const txValue = String((tx as unknown as Record<string, unknown>)[txField] ?? '');
                    const rowKey = `tx-${txIdx}-${txField}`;
                    const fieldLabel = `Tx ${txIdx + 1} - ${TX_FIELD_LABELS[txField]}`;
                    const isActiveHighlight =
                      activeHighlight?.source === 'transaction' &&
                      activeHighlight?.txIndex === txIdx &&
                      activeHighlight?.txField === txField;
                    const txCitation = transactionCitations?.[txIdx]?.[txField as keyof TransactionCitations];

                    return (
                      <TransactionFieldRow
                        key={rowKey}
                        txIdx={txIdx}
                        txField={txField}
                        txValue={txValue}
                        fieldLabel={fieldLabel}
                        rowKey={rowKey}
                        isEditing={editingField === rowKey}
                        isActiveHighlight={isActiveHighlight}
                        txCitation={txCitation}
                        citationsLoading={citationsLoading}
                        rowIndex={fields.length + txIdx * TX_FIELDS.length + txFieldIdx}
                        isSaved={savedField === rowKey}
                        onTransactionChange={onTransactionChange}
                        onHighlightRequest={onHighlightRequest}
                        onStartEdit={handleStartEdit}
                        onStopEdit={handleStopEdit}
                      />
                    );
                  })
                )}
              </>
            )}

            {/* Limited Partner rows (merged into same table) */}
            {hasLimitedPartners && limitedPartners.length > 0 && (
              <>
                <tr>
                  <td
                    colSpan={2}
                    className="px-3 sm:px-4 py-2.5 text-[10px] font-semibold text-brand-gray/60 uppercase tracking-wider bg-brand-light border-y border-gray-200"
                  >
                    Limited Partners ({limitedPartners.length})
                  </td>
                </tr>

                {limitedPartners.map((lp, lpIdx) =>
                  LP_FIELDS.map((lpField, lpFieldIdx) => {
                    const lpValue = String((lp as unknown as Record<string, unknown>)[lpField] ?? '');
                    const rowKey = `lp-${lpIdx}-${lpField}`;
                    const fieldLabel = `LP ${lpIdx + 1} - ${LP_FIELD_LABELS[lpField]}`;
                    const isActiveHighlight =
                      activeHighlight?.source === 'limitedPartner' &&
                      activeHighlight?.lpIndex === lpIdx &&
                      activeHighlight?.lpField === lpField;
                    const lpCitation = limitedPartnerCitations?.[lpIdx]?.[lpField as keyof LimitedPartnerCitations];
                    const lpBaseIdx = fields.length + transactions.length * TX_FIELDS.length;

                    return (
                      <TransactionFieldRow
                        key={rowKey}
                        txIdx={lpIdx}
                        txField={lpField}
                        txValue={lpValue}
                        fieldLabel={fieldLabel}
                        rowKey={rowKey}
                        isEditing={editingField === rowKey}
                        isActiveHighlight={isActiveHighlight}
                        txCitation={lpCitation}
                        citationsLoading={citationsLoading}
                        rowIndex={lpBaseIdx + lpIdx * LP_FIELDS.length + lpFieldIdx}
                        isSaved={savedField === rowKey}
                        onTransactionChange={onLimitedPartnerChange}
                        onHighlightRequest={onHighlightRequest ? (req) => onHighlightRequest({
                          ...req,
                          source: 'limitedPartner',
                          lpIndex: lpIdx,
                          lpField: lpField,
                        }) : undefined}
                        onStartEdit={handleStartEdit}
                        onStopEdit={handleStopEdit}
                      />
                    );
                  })
                )}
              </>
            )}
          </tbody>
        )}
      </table>
    </div>
  );
}
