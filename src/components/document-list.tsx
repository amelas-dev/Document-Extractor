'use client';

import { useRef, useState, useEffect, DragEvent, memo } from 'react';
import { DocumentRecord, DOCUMENT_TYPE_LABELS, ExpenseReportExtraction } from '@/lib/types/documents';
import { InvestorGroup } from '@/hooks/use-investor-groups';

/* ─── Live Elapsed Timer ─── */

const ElapsedTimer = memo(function ElapsedTimer({ startedAt }: { startedAt: number }) {
  const [elapsed, setElapsed] = useState(Math.floor((Date.now() - startedAt) / 1000));

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const display = elapsed < 60 ? `${elapsed}s` : `${Math.floor(elapsed / 60)}m ${elapsed % 60}s`;

  return (
    <span className="text-[10px] text-gray-400 tabular-nums font-mono">{display}</span>
  );
});

interface DocumentListProps {
  documents: DocumentRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onAddDocument: () => void;
  onFileDrop: (files: File[]) => void;
  groupingEnabled?: boolean;
  groups?: InvestorGroup[];
  assignments?: Record<string, string>;
  onAssignDocument?: (docId: string, groupId: string | null) => void;
  onCreateGroup?: (name: string) => void;
  onRenameGroup?: (groupId: string, name: string) => void;
  onDeleteGroup?: (groupId: string) => void;
}

/* ─── Status Badge ─── */

function StatusBadge({ status, retryCount }: { status: DocumentRecord['status']; retryCount?: number }) {
  switch (status) {
    case 'complete':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-brand/10 text-brand border border-brand/20">
          <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          Completed
        </span>
      );
    case 'extracting':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-brand/10 text-brand border border-brand/20">
          <svg className="animate-spin w-2.5 h-2.5" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Extracting
        </span>
      );
    case 'rate-limited':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-amber-50 text-amber-600 border border-amber-200">
          Rate Limited
          {retryCount != null && retryCount > 0 && ` #${retryCount}`}
        </span>
      );
    case 'phase1':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-600 border border-blue-200">
          <svg className="animate-spin w-2.5 h-2.5" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          AI Refining
        </span>
      );
    case 'needs-review':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-amber-50 text-amber-600 border border-amber-200">
          <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          Review
        </span>
      );
    case 'queued':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-brand-light text-brand-gray/70 border border-gray-200">
          Queued
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-red-50 text-red-600 border border-red-200">
          Error
        </span>
      );
    default:
      return null;
  }
}

/* ─── Expense Audit Mini Badge ─── */

function AuditMiniBadge({ data }: { data: ExpenseReportExtraction }) {
  const summary = data.auditSummary;
  if (!summary) return <StatusBadge status="complete" />;

  const isClean = summary.isClean;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border ${
      isClean
        ? 'bg-green-50 text-green-700 border-green-200'
        : 'bg-amber-50 text-amber-700 border-amber-200'
    }`}>
      {isClean ? (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
        </svg>
      ) : (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
        </svg>
      )}
      {isClean ? 'Audit OK' : `${summary.amountMismatches + summary.missingReceipts} issues`}
    </span>
  );
}

/* ─── Group Assignment Dropdown ─── */

function GroupAssignDropdown({
  docId,
  currentGroupId,
  groups,
  onAssign,
}: {
  docId: string;
  currentGroupId: string | null;
  groups: InvestorGroup[];
  onAssign: (docId: string, groupId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        className="p-0.5 rounded hover:bg-gray-200 text-gray-300 hover:text-gray-500 transition-colors opacity-40 group-hover:opacity-100"
        title="Assign to group"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
      </button>
      {open && (
        <div
          className="absolute top-full right-0 mt-1 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[140px]"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => { onAssign(docId, null); setOpen(false); }}
            className={`w-full text-left px-3 py-1.5 text-[11px] hover:bg-brand-light transition-colors ${currentGroupId === null ? 'text-brand font-medium' : 'text-brand-gray'}`}
          >
            Ungrouped
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              onClick={() => { onAssign(docId, g.id); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-[11px] hover:bg-brand-light transition-colors truncate ${currentGroupId === g.id ? 'text-brand font-medium' : 'text-brand-gray'}`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Document Card ─── */

interface DocumentCardProps {
  doc: DocumentRecord;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  groupingEnabled?: boolean;
  groups?: InvestorGroup[];
  currentGroupId?: string | null;
  onAssign?: (docId: string, groupId: string | null) => void;
}

function areDocCardPropsEqual(prev: DocumentCardProps, next: DocumentCardProps): boolean {
  return (
    prev.doc.id === next.doc.id &&
    prev.doc.status === next.doc.status &&
    prev.doc.fileName === next.doc.fileName &&
    prev.doc.documentType === next.doc.documentType &&
    prev.doc.retryCount === next.doc.retryCount &&
    prev.doc.extractionStartedAt === next.doc.extractionStartedAt &&
    prev.isSelected === next.isSelected &&
    prev.groupingEnabled === next.groupingEnabled &&
    prev.currentGroupId === next.currentGroupId &&
    prev.onSelect === next.onSelect &&
    prev.onRemove === next.onRemove &&
    prev.onAssign === next.onAssign &&
    prev.groups === next.groups
  );
}

const DocumentCard = memo(function DocumentCard({
  doc,
  isSelected,
  onSelect,
  onRemove,
  groupingEnabled,
  groups,
  currentGroupId,
  onAssign,
}: DocumentCardProps) {
  return (
    <div
      onClick={() => onSelect(doc.id)}
      className={`
        group flex-shrink-0 w-36 sm:w-44 rounded-lg border-2 cursor-pointer transition-all p-3 flex flex-col justify-between min-h-[120px] sm:min-h-[140px]
        ${isSelected
          ? 'border-brand bg-brand/5 shadow-md'
          : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
        }
      `}
    >
      {/* Top: Icon + Actions */}
      <div>
        <div className="flex items-start justify-between mb-2">
          <div className={`w-8 h-8 rounded-md flex items-center justify-center ${isSelected ? 'bg-brand/15' : 'bg-brand-light'}`}>
            <svg className={`w-4 h-4 ${isSelected ? 'text-brand' : 'text-brand-gray/50'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div className="flex items-center gap-0.5">
            {groupingEnabled && groups && onAssign && (
              <GroupAssignDropdown
                docId={doc.id}
                currentGroupId={currentGroupId ?? null}
                groups={groups}
                onAssign={onAssign}
              />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(doc.id);
              }}
              className="p-0.5 rounded hover:bg-gray-200 text-gray-300 hover:text-gray-500 transition-colors opacity-40 group-hover:opacity-100"
              aria-label="Remove document"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Filename */}
        <p className="text-sm font-medium text-brand-gray truncate leading-tight" title={doc.fileName}>
          {doc.fileName}
        </p>
        {/* Document Type */}
        <p className="text-[11px] text-gray-500 mt-0.5 truncate">
          {doc.documentType ? DOCUMENT_TYPE_LABELS[doc.documentType] : 'Detecting...'}
        </p>
      </div>

      {/* Bottom: Status + File Type */}
      <div className="mt-3 space-y-1">
        <div className="flex items-center justify-between gap-1">
          {doc.documentType === 'expense-report' && doc.status === 'complete' && doc.extractedData ? (
            <AuditMiniBadge data={doc.extractedData as ExpenseReportExtraction} />
          ) : (
            <StatusBadge status={doc.status} retryCount={doc.retryCount} />
          )}
          <span className="text-[10px] text-brand-gray/50 uppercase font-medium px-1.5 py-0.5 bg-brand-light rounded">
            {doc.fileType}
          </span>
        </div>
        {(doc.status === 'extracting' || doc.status === 'phase1') && doc.extractionStartedAt && (
          <div className="flex justify-center">
            <ElapsedTimer startedAt={doc.extractionStartedAt} />
          </div>
        )}
      </div>
    </div>
  );
}, areDocCardPropsEqual);

/* ─── Group Manager ─── */

function GroupManager({
  groups,
  onCreate,
  onRename,
  onDelete,
  onClose,
}: {
  groups: InvestorGroup[];
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  function handleCreate() {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setNewName('');
  }

  function startEdit(group: InvestorGroup) {
    setEditingId(group.id);
    setEditValue(group.name);
  }

  function commitEdit() {
    if (editingId && editValue.trim()) {
      onRename(editingId, editValue.trim());
    }
    setEditingId(null);
    setEditValue('');
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 min-w-[240px]">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-[11px] font-semibold text-brand-gray uppercase tracking-wider">Manage Groups</h4>
        <button onClick={onClose} className="p-0.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Close group manager">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {groups.length > 0 && (
        <div className="space-y-1.5 mb-2">
          {groups.map((g) => (
            <div key={g.id} className="flex items-center gap-1.5">
              {editingId === g.id ? (
                <input
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditingId(null); }}
                  autoFocus
                  className="flex-1 text-[11px] px-2 py-1 border border-brand/50 rounded focus:outline-none focus:ring-1 focus:ring-brand/50"
                />
              ) : (
                <span
                  className="flex-1 text-[11px] text-brand-gray truncate cursor-pointer hover:text-brand px-2 py-1"
                  onClick={() => startEdit(g)}
                  title="Click to rename"
                >
                  {g.name}
                </span>
              )}
              <button
                onClick={() => onDelete(g.id)}
                className="p-0.5 rounded text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors"
                title="Delete group"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add new group */}
      <div className="flex gap-1.5">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
          placeholder="New group name..."
          className="flex-1 text-[11px] px-2 py-1.5 border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50"
        />
        <button
          onClick={handleCreate}
          disabled={!newName.trim()}
          className="px-2 py-1.5 text-[10px] font-medium bg-brand text-white rounded hover:bg-brand/90 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          Add
        </button>
      </div>
    </div>
  );
}

/* ─── Add Document Card ─── */

function AddDocumentCard({
  onAddDocument,
  onFileDrop,
}: {
  onAddDocument: () => void;
  onFileDrop: (files: File[]) => void;
}) {
  const [cardDragActive, setCardDragActive] = useState(false);

  function handleCardDrag(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setCardDragActive(true);
    } else if (e.type === 'dragleave') {
      setCardDragActive(false);
    }
  }

  function handleCardDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setCardDragActive(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) onFileDrop(files);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onAddDocument}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAddDocument(); } }}
      onDragEnter={handleCardDrag}
      onDragOver={handleCardDrag}
      onDragLeave={handleCardDrag}
      onDrop={handleCardDrop}
      className={`flex-shrink-0 w-36 sm:w-44 rounded-lg border-2 border-dashed cursor-pointer transition-all flex flex-col items-center justify-center gap-2 min-h-[120px] sm:min-h-[140px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 ${
        cardDragActive
          ? 'border-brand bg-brand/5'
          : 'border-gray-300 hover:border-brand-gray/40 hover:bg-brand-light'
      }`}
    >
      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${cardDragActive ? 'bg-brand/15' : 'bg-brand-light'}`}>
        <svg className={`w-5 h-5 ${cardDragActive ? 'text-brand' : 'text-brand-gray/50'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </div>
      <div className="text-center">
        <span className={`text-xs font-medium ${cardDragActive ? 'text-brand' : 'text-brand-gray/70'}`}>Add Document(s)</span>
        <p className={`text-[10px] mt-0.5 ${cardDragActive ? 'text-brand/70' : 'text-brand-gray/50'}`}>Drop or click to select</p>
      </div>
    </div>
  );
}

/* ─── Main Component ─── */

export default function DocumentList({
  documents,
  selectedId,
  onSelect,
  onRemove,
  onAddDocument,
  onFileDrop,
  groupingEnabled,
  groups = [],
  assignments = {},
  onAssignDocument,
  onCreateGroup,
  onRenameGroup,
  onDeleteGroup,
}: DocumentListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showGroupManager, setShowGroupManager] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  const managerRef = useRef<HTMLDivElement>(null);

  // Detect if the document list overflows (needs scroll arrows)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const check = () => setCanScroll(el.scrollWidth > el.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [documents.length]);

  // Close group manager on click outside
  useEffect(() => {
    if (!showGroupManager) return;
    function handleClick(e: MouseEvent) {
      if (managerRef.current && !managerRef.current.contains(e.target as Node)) {
        setShowGroupManager(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showGroupManager]);

  function scrollLeft() {
    scrollRef.current?.scrollBy({ left: -200, behavior: 'smooth' });
  }

  function scrollRight() {
    scrollRef.current?.scrollBy({ left: 200, behavior: 'smooth' });
  }

  /* ─── Flat Layout (grouping OFF) ─── */
  if (!groupingEnabled) {
    return (
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Documents ({documents.length})
          </h2>
          {canScroll && (
            <div className="flex items-center gap-1">
              <button onClick={scrollLeft} className="p-2 sm:p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Scroll left">
                <svg className="w-5 h-5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button onClick={scrollRight} className="p-2 sm:p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Scroll right">
                <svg className="w-5 h-5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>

        <div ref={scrollRef} className="flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {documents.map((doc) => (
            <DocumentCard
              key={doc.id}
              doc={doc}
              isSelected={doc.id === selectedId}
              onSelect={onSelect}
              onRemove={onRemove}
            />
          ))}
          <AddDocumentCard onAddDocument={onAddDocument} onFileDrop={onFileDrop} />
        </div>
      </div>
    );
  }

  /* ─── Grouped Layout (grouping ON) ─── */
  const ungroupedDocs = documents.filter((d) => !assignments[d.id]);

  return (
    <div>
      {/* Section Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Documents ({documents.length})
        </h2>
        <div className="flex items-center gap-2">
          {/* Manage Groups */}
          <div className="relative" ref={managerRef}>
            <button
              onClick={() => setShowGroupManager(!showGroupManager)}
              className="text-[10px] font-medium text-brand-gray/60 hover:text-brand px-2 py-1 rounded hover:bg-brand-light transition-colors flex items-center gap-1"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              Manage Groups
            </button>
            {showGroupManager && onCreateGroup && onRenameGroup && onDeleteGroup && (
              <div className="absolute top-full right-0 mt-1 z-30">
                <GroupManager
                  groups={groups}
                  onCreate={onCreateGroup}
                  onRename={onRenameGroup}
                  onDelete={onDeleteGroup}
                  onClose={() => setShowGroupManager(false)}
                />
              </div>
            )}
          </div>

          {/* Scroll Arrows */}
          {canScroll && (
            <div className="flex items-center gap-1">
              <button onClick={scrollLeft} className="p-2 sm:p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Scroll left">
                <svg className="w-5 h-5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button onClick={scrollRight} className="p-2 sm:p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Scroll right">
                <svg className="w-5 h-5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Grouped Cards Row */}
      <div ref={scrollRef} className="flex gap-5 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {groups.map((group) => {
          const groupDocs = documents.filter((d) => assignments[d.id] === group.id);

          return (
            <div key={group.id} className="flex-shrink-0">
              {/* Group Label */}
              <div className="flex items-center gap-1.5 mb-2 px-1">
                <svg className="w-3 h-3 text-brand/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
                <span className="text-[10px] font-semibold text-brand-gray/60 uppercase tracking-wider truncate max-w-[180px]">
                  {group.name}
                </span>
                <span className="text-[10px] text-gray-400">({groupDocs.length})</span>
              </div>

              {/* Group Cards */}
              <div className="flex gap-3 pl-1 pr-2 py-1 border-l-2 border-brand/30 rounded-r-lg min-h-[120px] sm:min-h-[140px]">
                {groupDocs.length > 0 ? (
                  groupDocs.map((doc) => (
                    <DocumentCard
                      key={doc.id}
                      doc={doc}
                      isSelected={doc.id === selectedId}
                      onSelect={onSelect}
                      onRemove={onRemove}
                      groupingEnabled
                      groups={groups}
                      currentGroupId={group.id}
                      onAssign={onAssignDocument}
                    />
                  ))
                ) : (
                  <div className="flex items-center justify-center w-36 sm:w-44 text-[10px] text-gray-400 italic">
                    No documents
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Ungrouped Section */}
        <div className="flex-shrink-0">
          <div className="flex items-center gap-1.5 mb-2 px-1">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
              Ungrouped
            </span>
            <span className="text-[10px] text-gray-400">({ungroupedDocs.length})</span>
          </div>

          <div className="flex gap-3 pl-1 pr-2 py-1 min-h-[120px] sm:min-h-[140px]">
            {ungroupedDocs.map((doc) => (
              <DocumentCard
                key={doc.id}
                doc={doc}
                isSelected={doc.id === selectedId}
                onSelect={onSelect}
                onRemove={onRemove}
                groupingEnabled
                groups={groups}
                currentGroupId={null}
                onAssign={onAssignDocument}
              />
            ))}
            <AddDocumentCard onAddDocument={onAddDocument} onFileDrop={onFileDrop} />
          </div>
        </div>
      </div>
    </div>
  );
}
