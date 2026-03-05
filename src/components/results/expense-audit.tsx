'use client';

import { useState, useMemo } from 'react';
import {
  ExpenseReportExtraction,
  AuditStatus,
  HighlightRequest,
} from '@/lib/types/documents';
import { parseCurrency } from '@/lib/extraction/patterns';

interface ExpenseAuditProps {
  data: ExpenseReportExtraction;
  onHighlightRequest: (req: HighlightRequest) => void;
  activeHighlight: HighlightRequest | null;
  auditOverrides?: Record<number, 'approved' | 'rejected'>;
  onOverrideChange?: (lineIndex: number, status: 'approved' | 'rejected' | null) => void;
}

/* ─── Status Badge ─── */

const STATUS_CONFIG: Record<AuditStatus, { label: string; bg: string; text: string; border: string }> = {
  'matched': { label: 'Matched', bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
  'amount-mismatch': { label: 'Mismatch', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  'missing-receipt': { label: 'Missing Receipt', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  'unmatched-receipt': { label: 'Unmatched Receipt', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
};

function AuditStatusBadge({ status }: { status: AuditStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${config.bg} ${config.text} border ${config.border}`}>
      {status === 'matched' && (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      )}
      {status === 'amount-mismatch' && (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
        </svg>
      )}
      {status === 'missing-receipt' && (
        <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )}
      {config.label}
    </span>
  );
}

/* ─── Override Toggle ─── */

function OverrideToggle({
  lineIndex,
  currentOverride,
  onOverrideChange,
}: {
  lineIndex: number;
  currentOverride?: 'approved' | 'rejected' | null;
  onOverrideChange?: (lineIndex: number, status: 'approved' | 'rejected' | null) => void;
}) {
  if (!onOverrideChange) return null;

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => onOverrideChange(lineIndex, currentOverride === 'approved' ? null : 'approved')}
        className={`p-1 rounded transition-colors ${
          currentOverride === 'approved'
            ? 'bg-green-100 text-green-700'
            : 'text-gray-300 hover:text-green-600 hover:bg-green-50'
        }`}
        title="Approve"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </button>
      <button
        onClick={() => onOverrideChange(lineIndex, currentOverride === 'rejected' ? null : 'rejected')}
        className={`p-1 rounded transition-colors ${
          currentOverride === 'rejected'
            ? 'bg-red-100 text-red-700'
            : 'text-gray-300 hover:text-red-600 hover:bg-red-50'
        }`}
        title="Reject"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/* ─── Filter Chip ─── */

function FilterChip({
  label,
  count,
  active,
  onClick,
  color,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  color: 'gray' | 'green' | 'red' | 'amber' | 'purple';
}) {
  if (count === 0 && !active && color !== 'gray') return null;

  const colorMap = {
    gray: active ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
    green: active ? 'bg-green-600 text-white' : 'bg-green-50 text-green-700 hover:bg-green-100',
    red: active ? 'bg-red-600 text-white' : 'bg-red-50 text-red-700 hover:bg-red-100',
    amber: active ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100',
    purple: active ? 'bg-purple-600 text-white' : 'bg-purple-50 text-purple-700 hover:bg-purple-100',
  };

  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${colorMap[color]}`}
    >
      {label}
      <span className={`${active ? 'bg-white/20' : 'bg-black/5'} px-1 rounded-full`}>{count}</span>
    </button>
  );
}

/* ─── Comparison Field ─── */

function ComparisonField({
  label,
  value,
  isMoney,
  mismatch,
}: {
  label: string;
  value?: string | null;
  isMoney?: boolean;
  mismatch?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-1">
      <span className="text-[10px] text-gray-400 shrink-0">{label}</span>
      <span
        className={`text-right truncate ${isMoney ? 'font-mono' : ''} ${
          mismatch ? 'text-red-600 font-semibold' : 'text-brand-gray'
        }`}
      >
        {value || <span className="text-gray-300">&mdash;</span>}
      </span>
    </div>
  );
}

/* ─── Search Icon ─── */

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className || 'w-3 h-3'} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );
}

/* ─── Main Component ─── */

export default function ExpenseAudit({
  data,
  onHighlightRequest,
  activeHighlight,
  auditOverrides,
  onOverrideChange,
}: ExpenseAuditProps) {
  const [activeFilter, setActiveFilter] = useState<AuditStatus | 'overridden' | null>(null);
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());
  const [allExpanded, setAllExpanded] = useState(false);
  const [showUnmatchedReceipts, setShowUnmatchedReceipts] = useState(false);

  const { auditSummary, auditResults, expenseLineItems, receipts } = data;

  // Compute effective audit status accounting for overrides
  const getEffectiveStatus = (lineIndex: number, originalStatus: AuditStatus): AuditStatus | 'overridden' => {
    const override = auditOverrides?.[lineIndex];
    if (override) return 'overridden';
    return originalStatus;
  };

  const overrideCount = auditOverrides ? Object.keys(auditOverrides).length : 0;

  // Collect unmatched receipts (those not referenced by any audit result)
  const matchedReceiptIndices = new Set(
    auditResults?.filter((r) => r.receiptIndex != null).map((r) => r.receiptIndex!) ?? []
  );
  const unmatchedReceipts = receipts
    ?.map((r, i) => ({ ...r, index: i }))
    .filter((_, i) => !matchedReceiptIndices.has(i)) ?? [];

  // Filter audit results based on active filter chip
  const filteredResults = useMemo(() => {
    if (!auditResults) return [];
    if (activeFilter === null) return auditResults;
    if (activeFilter === 'overridden') {
      return auditResults.filter((r) => auditOverrides?.[r.lineItemIndex] != null);
    }
    return auditResults.filter((r) => r.status === activeFilter);
  }, [auditResults, activeFilter, auditOverrides]);

  // Reconciliation: compare header total vs line item sum
  const reconciliation = useMemo(() => {
    if (!data.reportTotal || !auditSummary?.reportTotal) return null;
    const headerVal = parseCurrency(data.reportTotal);
    const lineItemVal = parseCurrency(auditSummary.reportTotal);
    if (headerVal === null || lineItemVal === null) return null;
    const diff = lineItemVal - headerVal;
    if (Math.abs(diff) <= 0.01) return null;
    return {
      headerTotal: data.reportTotal,
      lineItemTotal: auditSummary.reportTotal,
      difference: diff,
      formattedDiff: `$${Math.abs(diff).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    };
  }, [data.reportTotal, auditSummary?.reportTotal]);

  const toggleCard = (idx: number) => {
    setExpandedCards((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleAllExpanded = () => {
    if (allExpanded) {
      setExpandedCards(new Set());
    } else {
      setExpandedCards(new Set(filteredResults.map((_, i) => i)));
    }
    setAllExpanded(!allExpanded);
  };

  const handleHighlightLineItem = (lineIndex: number) => {
    const item = expenseLineItems[lineIndex];
    if (!item) return;
    const searchText = item.vendor && item.amount
      ? item.amount
      : item.vendor || item.description || '';
    onHighlightRequest({
      source: 'field',
      fieldKey: `expenseLineItems[${lineIndex}]`,
      searchText,
      fieldLabel: `Line ${lineIndex + 1}: ${item.vendor || item.description || ''}`,
    });
  };

  const handleHighlightReceipt = (receiptIndex: number) => {
    const receipt = receipts[receiptIndex];
    if (!receipt) return;
    onHighlightRequest({
      source: 'field',
      fieldKey: `receipts[${receiptIndex}]`,
      searchText: receipt.amount || receipt.vendor || '',
      fieldLabel: `Receipt: ${receipt.vendor || ''}`,
      sourcePage: receipt.sourcePage ?? undefined,
    });
  };

  const hasAuditResults = auditResults && auditResults.length > 0;
  const hasLineItems = expenseLineItems && expenseLineItems.length > 0;

  return (
    <div className="p-4 space-y-4">
      {/* ─── Report Header ─── */}
      <div className="bg-brand-light rounded-lg p-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-gray-500 block">Employee</span>
            <span className="font-medium text-brand-gray">{data.employeeName || 'N/A'}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Report</span>
            <span className="font-medium text-brand-gray truncate block">{data.reportName || data.reportId || 'N/A'}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Stated Total</span>
            <span className="font-semibold text-brand-gray">{data.reportTotal || 'N/A'}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Status</span>
            <span className="font-medium text-brand-gray">{data.approvalStatus || 'N/A'}</span>
          </div>
        </div>
        {(data.submissionDate || data.department || data.approverName) && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs mt-2 pt-2 border-t border-gray-200">
            {data.submissionDate && (
              <div>
                <span className="text-gray-500 block">Submitted</span>
                <span className="font-medium text-brand-gray">{data.submissionDate}</span>
              </div>
            )}
            {data.department && (
              <div>
                <span className="text-gray-500 block">Department</span>
                <span className="font-medium text-brand-gray">{data.department}</span>
              </div>
            )}
            {data.approverName && (
              <div>
                <span className="text-gray-500 block">Approver</span>
                <span className="font-medium text-brand-gray">{data.approverName}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─── Reconciliation Warning ─── */}
      {reconciliation && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2.5">
          <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <div className="text-xs space-y-1">
            <span className="font-semibold text-red-700 block">Total Reconciliation Mismatch</span>
            <div className="text-red-600 space-y-0.5">
              <div>
                Stated report total: <span className="font-mono font-semibold">{reconciliation.headerTotal}</span>
              </div>
              <div>
                Sum of {auditSummary!.totalLineItems} line items: <span className="font-mono font-semibold">{reconciliation.lineItemTotal}</span>
              </div>
              <div>
                Difference: <span className="font-mono font-semibold">{reconciliation.formattedDiff}</span>
                {reconciliation.difference > 0 ? ' (line items exceed stated total)' : ' (stated total exceeds line items)'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Audit Summary Dashboard ─── */}
      {auditSummary && (
        <div className="bg-brand-light rounded-lg p-3 space-y-2">
          {/* Status line + totals */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {auditSummary.isClean && overrideCount === 0 ? (
                <span className="flex items-center gap-1 text-green-700 text-xs font-semibold">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Audit Clean
                </span>
              ) : (
                <span className="flex items-center gap-1 text-amber-700 text-xs font-semibold">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Issues Found
                </span>
              )}
            </div>
            <div className="text-xs text-right space-y-0.5">
              <div className="text-gray-500">
                <span className="text-gray-400">Line items: </span>
                <span className="font-mono font-medium">{auditSummary.reportTotal}</span>
              </div>
              {auditSummary.receiptTotal && auditSummary.receiptTotal !== auditSummary.reportTotal && (
                <div className="text-red-500">
                  <span className="text-red-400">Receipts: </span>
                  <span className="font-mono font-medium">{auditSummary.receiptTotal}</span>
                </div>
              )}
            </div>
          </div>

          {/* Segmented progress bar */}
          {auditSummary.totalLineItems > 0 && (
            <div className="flex h-1.5 rounded-full overflow-hidden bg-gray-200">
              {auditSummary.matched > 0 && (
                <div
                  className="bg-green-500 transition-all"
                  style={{ width: `${(auditSummary.matched / auditSummary.totalLineItems) * 100}%` }}
                />
              )}
              {auditSummary.amountMismatches > 0 && (
                <div
                  className="bg-red-400 transition-all"
                  style={{ width: `${(auditSummary.amountMismatches / auditSummary.totalLineItems) * 100}%` }}
                />
              )}
              {auditSummary.missingReceipts > 0 && (
                <div
                  className="bg-amber-400 transition-all"
                  style={{ width: `${(auditSummary.missingReceipts / auditSummary.totalLineItems) * 100}%` }}
                />
              )}
            </div>
          )}

          {/* Filter chips */}
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              label="All"
              count={auditSummary.totalLineItems}
              active={activeFilter === null}
              onClick={() => setActiveFilter(null)}
              color="gray"
            />
            <FilterChip
              label="Matched"
              count={auditSummary.matched}
              active={activeFilter === 'matched'}
              onClick={() => setActiveFilter(activeFilter === 'matched' ? null : 'matched')}
              color="green"
            />
            <FilterChip
              label="Mismatch"
              count={auditSummary.amountMismatches}
              active={activeFilter === 'amount-mismatch'}
              onClick={() => setActiveFilter(activeFilter === 'amount-mismatch' ? null : 'amount-mismatch')}
              color="red"
            />
            <FilterChip
              label="Missing"
              count={auditSummary.missingReceipts}
              active={activeFilter === 'missing-receipt'}
              onClick={() => setActiveFilter(activeFilter === 'missing-receipt' ? null : 'missing-receipt')}
              color="amber"
            />
            {overrideCount > 0 && (
              <FilterChip
                label="Overridden"
                count={overrideCount}
                active={activeFilter === 'overridden'}
                onClick={() => setActiveFilter(activeFilter === 'overridden' ? null : 'overridden')}
                color="purple"
              />
            )}
          </div>
        </div>
      )}

      {/* ─── Reconciliation Cards ─── */}
      {hasAuditResults && (
        <div className="space-y-1.5">
          {/* Section header */}
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
              Line Items ({filteredResults.length}{activeFilter ? ` of ${auditResults.length}` : ''})
            </span>
            <button
              onClick={toggleAllExpanded}
              className="text-[10px] text-gray-400 hover:text-brand transition-colors"
            >
              {allExpanded ? 'Collapse All' : 'Expand All'}
            </button>
          </div>

          {/* Cards */}
          {filteredResults.map((result, idx) => {
            const lineItem = expenseLineItems[result.lineItemIndex];
            const receipt = result.receiptIndex != null ? receipts[result.receiptIndex] : null;
            const override = auditOverrides?.[result.lineItemIndex];
            const effectiveStatus = getEffectiveStatus(result.lineItemIndex, result.status);
            const isExpanded = expandedCards.has(idx);
            const isHighlighted = activeHighlight?.fieldKey === `expenseLineItems[${result.lineItemIndex}]`;

            const borderColor = {
              'matched': 'border-green-200',
              'amount-mismatch': 'border-red-200',
              'missing-receipt': 'border-amber-200',
              'unmatched-receipt': 'border-blue-200',
              'overridden': override === 'approved' ? 'border-green-300' : 'border-red-300',
            }[effectiveStatus] || 'border-gray-200';

            const bgTint = {
              'matched': '',
              'amount-mismatch': '',
              'missing-receipt': '',
              'unmatched-receipt': '',
              'overridden': override === 'approved' ? 'bg-green-50/30' : 'bg-red-50/30',
            }[effectiveStatus] || '';

            return (
              <div
                key={idx}
                className={`border rounded-lg overflow-hidden transition-colors ${borderColor} ${
                  isHighlighted ? 'ring-2 ring-amber-300' : ''
                }`}
              >
                {/* Card Header (always visible) */}
                <button
                  onClick={() => toggleCard(idx)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-gray-50 ${bgTint}`}
                >
                  {/* Line number */}
                  <span className="text-[10px] font-mono text-gray-400 w-5 shrink-0 text-right">
                    {result.lineItemIndex + 1}
                  </span>

                  {/* Status dot */}
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      result.status === 'matched'
                        ? 'bg-green-500'
                        : result.status === 'amount-mismatch'
                          ? 'bg-red-500'
                          : result.status === 'missing-receipt'
                            ? 'bg-amber-500'
                            : 'bg-blue-500'
                    }`}
                  />

                  {/* Vendor + type */}
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-medium text-brand-gray truncate block">
                      {lineItem?.vendor || lineItem?.description || 'Unknown'}
                    </span>
                    {lineItem?.expenseType && (
                      <span className="text-[10px] text-gray-400">{lineItem.expenseType}</span>
                    )}
                  </div>

                  {/* Amount + status indicator */}
                  <div className="flex items-center gap-1.5 shrink-0 text-right">
                    <span className="text-xs font-mono text-brand-gray">{result.reportedAmount || '\u2014'}</span>
                    {result.status === 'matched' && (
                      <svg className="w-3 h-3 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                    {result.status === 'amount-mismatch' && (
                      <span className="text-[10px] text-red-600 font-mono font-semibold whitespace-nowrap">
                        {result.amountDifference || '\u0394'}
                      </span>
                    )}
                    {result.status === 'missing-receipt' && (
                      <span className="text-[10px] text-amber-600 font-semibold whitespace-nowrap">NO RCPT</span>
                    )}
                  </div>

                  {/* Chevron */}
                  <svg
                    className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Card Body (expanded) */}
                {isExpanded && (
                  <div className="border-t border-gray-100 px-3 py-2.5 space-y-2">
                    {/* Two-column reconciliation */}
                    <div className="grid grid-cols-2 gap-2">
                      {/* LEFT: Claimed Expense */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                            Claimed
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleHighlightLineItem(result.lineItemIndex);
                            }}
                            className="p-0.5 rounded text-gray-300 hover:text-brand hover:bg-brand/5 transition-colors"
                            title="Find line item in document"
                          >
                            <SearchIcon />
                          </button>
                        </div>
                        <div className="bg-gray-50 rounded p-2 space-y-1 text-xs">
                          <ComparisonField label="Vendor" value={lineItem?.vendor} />
                          <ComparisonField label="Date" value={lineItem?.date} />
                          <ComparisonField label="Amount" value={result.reportedAmount} isMoney />
                          <ComparisonField label="Type" value={lineItem?.expenseType} />
                          {lineItem?.city && <ComparisonField label="City" value={lineItem.city} />}
                          {lineItem?.paymentType && <ComparisonField label="Payment" value={lineItem.paymentType} />}
                          {lineItem?.description && lineItem.description !== lineItem.vendor && (
                            <ComparisonField label="Desc" value={lineItem.description} />
                          )}
                        </div>
                      </div>

                      {/* RIGHT: Receipt Evidence */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                            Receipt
                          </span>
                          {receipt && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleHighlightReceipt(result.receiptIndex!);
                              }}
                              className="p-0.5 rounded text-gray-300 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              title={`Find receipt in document${receipt.sourcePage ? ` (page ${receipt.sourcePage})` : ''}`}
                            >
                              <SearchIcon />
                            </button>
                          )}
                        </div>
                        {receipt ? (
                          <div
                            className={`rounded p-2 space-y-1 text-xs ${
                              result.status === 'matched'
                                ? 'bg-green-50'
                                : result.status === 'amount-mismatch'
                                  ? 'bg-red-50'
                                  : 'bg-gray-50'
                            }`}
                          >
                            <ComparisonField
                              label="Vendor"
                              value={receipt.vendor}
                              mismatch={
                                !!receipt.vendor &&
                                !!lineItem?.vendor &&
                                receipt.vendor.toLowerCase() !== lineItem.vendor.toLowerCase()
                              }
                            />
                            <ComparisonField label="Date" value={receipt.date} />
                            <ComparisonField
                              label="Amount"
                              value={result.receiptAmount}
                              isMoney
                              mismatch={result.status === 'amount-mismatch'}
                            />
                            {receipt.description && (
                              <ComparisonField label="Desc" value={receipt.description} />
                            )}
                            {receipt.sourcePage != null && (
                              <ComparisonField label="Page" value={String(receipt.sourcePage)} />
                            )}
                          </div>
                        ) : (
                          <div className="bg-amber-50 rounded p-2 flex flex-col items-center justify-center text-center min-h-[80px]">
                            <svg
                              className="w-5 h-5 text-amber-400 mb-1"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                              />
                            </svg>
                            <span className="text-[10px] text-amber-600 font-medium">No receipt found</span>
                            <span className="text-[10px] text-amber-500 mt-0.5">Missing from PDF</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Amount difference callout */}
                    {result.status === 'amount-mismatch' && result.amountDifference && (
                      <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                        <svg className="w-3.5 h-3.5 text-red-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        <span className="text-[10px] text-red-700">
                          Amount difference: <span className="font-mono font-semibold">{result.amountDifference}</span>
                        </span>
                      </div>
                    )}

                    {/* Notes */}
                    {result.notes && (
                      <div className="bg-gray-50 rounded px-2.5 py-1.5 text-[10px] text-gray-600 leading-relaxed">
                        {result.notes}
                      </div>
                    )}

                    {/* Action row: status badge + overrides */}
                    <div className="flex items-center justify-between pt-1">
                      <div>
                        {effectiveStatus === 'overridden' ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${
                              override === 'approved'
                                ? 'bg-green-100 text-green-700 border border-green-300'
                                : 'bg-red-100 text-red-700 border border-red-300'
                            }`}
                          >
                            {override === 'approved' ? 'Approved' : 'Rejected'}
                          </span>
                        ) : (
                          <AuditStatusBadge status={result.status} />
                        )}
                      </div>
                      {result.status !== 'matched' && (
                        <OverrideToggle
                          lineIndex={result.lineItemIndex}
                          currentOverride={override}
                          onOverrideChange={onOverrideChange}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Empty filter state */}
          {filteredResults.length === 0 && activeFilter && (
            <div className="text-center py-4 text-gray-400 text-xs">
              No {activeFilter === 'overridden' ? 'overridden' : activeFilter} items.{' '}
              <button onClick={() => setActiveFilter(null)} className="text-brand hover:underline">
                Show all
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─── Unmatched Receipts (Collapsible) ─── */}
      {unmatchedReceipts.length > 0 && (
        <div className="border border-blue-200 rounded-lg overflow-hidden">
          <button
            onClick={() => setShowUnmatchedReceipts(!showUnmatchedReceipts)}
            className="w-full flex items-center justify-between px-3 py-2 bg-blue-50 hover:bg-blue-100 transition-colors"
          >
            <div className="flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <span className="text-xs font-semibold text-blue-700">Unmatched Receipts</span>
              <span className="bg-blue-100 text-blue-600 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
                {unmatchedReceipts.length}
              </span>
            </div>
            <svg
              className={`w-3.5 h-3.5 text-blue-400 transition-transform ${showUnmatchedReceipts ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showUnmatchedReceipts && (
            <div className="max-h-[200px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0">
                  <tr className="bg-blue-50/80 border-b border-blue-200">
                    <th className="px-2 py-1.5 text-left font-semibold text-blue-600">Vendor</th>
                    <th className="px-2 py-1.5 text-left font-semibold text-blue-600">Date</th>
                    <th className="px-2 py-1.5 text-right font-semibold text-blue-600">Amount</th>
                    <th className="px-2 py-1.5 text-center font-semibold text-blue-600">Pg</th>
                    <th className="px-2 py-1.5 w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {unmatchedReceipts.map((receipt) => (
                    <tr key={receipt.index} className="border-b border-blue-100 hover:bg-blue-50/50">
                      <td className="px-2 py-1.5 text-brand-gray truncate max-w-[120px]">
                        {receipt.vendor || '\u2014'}
                      </td>
                      <td className="px-2 py-1.5 text-brand-gray whitespace-nowrap">{receipt.date || '\u2014'}</td>
                      <td className="px-2 py-1.5 text-right font-mono text-brand-gray">{receipt.amount || '\u2014'}</td>
                      <td className="px-2 py-1.5 text-center text-gray-400">{receipt.sourcePage ?? '\u2014'}</td>
                      <td className="px-2 py-1.5 text-center">
                        <button
                          onClick={() => handleHighlightReceipt(receipt.index)}
                          className="p-0.5 rounded text-gray-300 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          title="Find in document"
                        >
                          <SearchIcon />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── Fallback: raw line items when audit failed ─── */}
      {!hasAuditResults && hasLineItems && (
        <div className="space-y-2">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex items-start gap-2">
            <svg className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <div>
              <span className="text-xs font-semibold text-amber-700 block">Receipt matching unavailable</span>
              <span className="text-[10px] text-amber-600">
                The AI could not match receipts to line items. Showing {expenseLineItems.length} claimed expenses below.
                {receipts && receipts.length > 0 && ` ${receipts.length} receipt images were found but could not be reconciled.`}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-1">
              Claimed Expenses ({expenseLineItems.length})
            </span>
            {expenseLineItems.map((item, idx) => (
              <div key={idx} className="border border-gray-200 rounded-lg px-3 py-2 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] font-mono text-gray-400 w-5 shrink-0 text-right">{idx + 1}</span>
                    <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-brand-gray truncate block">
                        {item.vendor || item.description || 'Unknown'}
                      </span>
                      {item.date && <span className="text-[10px] text-gray-400">{item.date}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-brand-gray">{item.amount || '\u2014'}</span>
                    <button
                      onClick={() => handleHighlightLineItem(idx)}
                      className="p-1 rounded text-gray-300 hover:text-brand hover:bg-brand/5 transition-colors"
                      title="Find in document"
                    >
                      <SearchIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── No data at all ─── */}
      {!hasAuditResults && !hasLineItems && (
        <div className="text-center py-8 text-gray-400 text-sm">
          No expense data available for this document.
        </div>
      )}
    </div>
  );
}
