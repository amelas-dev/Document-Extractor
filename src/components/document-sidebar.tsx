'use client';

import { useRef, useState, useEffect, useLayoutEffect, DragEvent, memo, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { DocumentRecord, DocumentType, DOCUMENT_TYPE_LABELS, ExpenseReportExtraction } from '@/lib/types/documents';
import { InvestorGroup } from '@/hooks/use-investor-groups';

/* ─── Types ─── */

export type SortBy = 'name' | 'status' | 'type' | 'date';

interface DocumentSidebarProps {
  documents: DocumentRecord[];
  allDocuments: DocumentRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onAddDocument: () => void;
  onFileDrop: (files: File[]) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  sortBy: SortBy;
  onSortChange: (sort: SortBy) => void;
  filterStatus: string;
  onFilterStatusChange: (status: string) => void;
  filterType: string;
  onFilterTypeChange: (type: string) => void;
  groupingEnabled?: boolean;
  groups?: InvestorGroup[];
  assignments?: Record<string, string>;
  onAssignDocument?: (docId: string, groupId: string | null) => void;
  onCreateGroup?: (name: string) => void;
  onRenameGroup?: (groupId: string, name: string) => void;
  onDeleteGroup?: (groupId: string) => void;
}

/* ─── Elapsed Timer ─── */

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

/* ─── Status Dot ─── */

function StatusDot({ status }: { status: DocumentRecord['status'] }) {
  const baseClass = 'w-2 h-2 rounded-full shrink-0 transition-colors duration-500';
  switch (status) {
    case 'complete':
      return <span className={`${baseClass} bg-emerald-500`} />;
    case 'extracting':
    case 'phase1':
      return <span className={`${baseClass} bg-blue-500 animate-pulse`} />;
    case 'queued':
      return <span className={`${baseClass} bg-gray-300`} />;
    case 'rate-limited':
    case 'needs-review':
      return <span className={`${baseClass} bg-amber-500`} />;
    case 'error':
      return <span className={`${baseClass} bg-red-500`} />;
    default:
      return <span className={`${baseClass} bg-gray-300`} />;
  }
}

/* ─── Group Assign Dropdown ─── */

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
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // Position the dropdown relative to the trigger button using fixed coords
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    setPos({ top: rect.bottom + 4, left: rect.left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (
        ref.current && !ref.current.contains(e.target as Node) &&
        btnRef.current && !btnRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={btnRef}
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="p-0.5 rounded hover:bg-gray-200 text-gray-300 hover:text-gray-500 transition-colors opacity-0 group-hover:opacity-100"
        title="Assign to group"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
      </button>
      {open && pos && createPortal(
        <div
          ref={ref}
          className="fixed z-[9999] bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[140px]"
          style={{ top: pos.top, left: pos.left }}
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
        </div>,
        document.body
      )}
    </div>
  );
}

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
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 min-w-[220px]">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-[11px] font-semibold text-brand-gray uppercase tracking-wider">Manage Groups</h4>
        <button onClick={onClose} className="p-0.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Close">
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

/* ─── Sidebar Item ─── */

interface SidebarItemProps {
  doc: DocumentRecord;
  isSelected: boolean;
  justCompleted?: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  groupingEnabled?: boolean;
  groups?: InvestorGroup[];
  currentGroupId?: string | null;
  onAssign?: (docId: string, groupId: string | null) => void;
}

function areSidebarItemPropsEqual(prev: SidebarItemProps, next: SidebarItemProps): boolean {
  return (
    prev.doc.id === next.doc.id &&
    prev.doc.status === next.doc.status &&
    prev.doc.fileName === next.doc.fileName &&
    prev.doc.documentType === next.doc.documentType &&
    prev.doc.retryCount === next.doc.retryCount &&
    prev.doc.extractionStartedAt === next.doc.extractionStartedAt &&
    prev.isSelected === next.isSelected &&
    prev.justCompleted === next.justCompleted &&
    prev.groupingEnabled === next.groupingEnabled &&
    prev.currentGroupId === next.currentGroupId &&
    prev.onSelect === next.onSelect &&
    prev.onRemove === next.onRemove &&
    prev.onAssign === next.onAssign &&
    prev.groups === next.groups
  );
}

const SidebarItem = memo(function SidebarItem({
  doc,
  isSelected,
  justCompleted,
  onSelect,
  onRemove,
  groupingEnabled,
  groups,
  currentGroupId,
  onAssign,
}: SidebarItemProps) {
  const isExpenseAudit = doc.documentType === 'expense-report' && doc.status === 'complete' && doc.extractedData;
  const auditData = isExpenseAudit ? (doc.extractedData as ExpenseReportExtraction) : null;
  const auditClean = auditData?.auditSummary?.isClean;

  return (
    <div
      onClick={() => onSelect(doc.id)}
      className={`
        group flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors min-h-[44px]
        ${isSelected
          ? 'bg-brand/5 border-l-2 border-brand'
          : 'border-l-2 border-transparent hover:bg-brand-light'
        }
        ${justCompleted ? 'animate-[completion-glow_1.5s_ease-out]' : ''}
      `}
    >
      {/* Status dot */}
      <StatusDot status={doc.status} />

      {/* File info */}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-brand-gray truncate leading-tight" title={doc.fileName}>
          {doc.fileName}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          {doc.documentType && (
            <span className="text-[10px] text-gray-400 truncate">
              {DOCUMENT_TYPE_LABELS[doc.documentType]}
            </span>
          )}
          {!doc.documentType && doc.status !== 'queued' && (
            <span className="text-[10px] text-gray-400 italic">Detecting...</span>
          )}
          {(doc.status === 'extracting' || doc.status === 'phase1') && doc.extractionStartedAt && (
            <ElapsedTimer startedAt={doc.extractionStartedAt} />
          )}
        </div>
      </div>

      {/* Audit badge for expense reports */}
      {auditData?.auditSummary && (
        <span className={`shrink-0 w-2 h-2 rounded-full ${auditClean ? 'bg-emerald-500' : 'bg-amber-500'}`} title={auditClean ? 'Audit clean' : 'Audit issues'} />
      )}

      {/* Actions */}
      <div className="flex items-center gap-0.5 shrink-0">
        {groupingEnabled && groups && onAssign && (
          <GroupAssignDropdown
            docId={doc.id}
            currentGroupId={currentGroupId ?? null}
            groups={groups}
            onAssign={onAssign}
          />
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onRemove(doc.id); }}
          className="p-0.5 rounded hover:bg-gray-200 text-gray-300 hover:text-gray-500 transition-colors opacity-0 group-hover:opacity-100"
          aria-label="Remove document"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}, areSidebarItemPropsEqual);

/* ─── Batch Status Bar ─── */

function BatchStatus({ documents }: { documents: DocumentRecord[] }) {
  const total = documents.length;
  if (total === 0) return null;

  const completed = documents.filter((d) => d.status === 'complete' || d.status === 'needs-review').length;
  const extracting = documents.filter((d) => d.status === 'extracting' || d.status === 'phase1').length;
  const errors = documents.filter((d) => d.status === 'error').length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="px-3 py-2 border-b border-gray-100">
      <div className="flex items-center justify-between text-[10px] text-gray-500 mb-1">
        <span>{completed}/{total} complete</span>
        <span className="flex items-center gap-2">
          {extracting > 0 && (
            <span className="flex items-center gap-1 text-blue-500">
              <svg className="animate-spin w-2.5 h-2.5" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              {extracting}
            </span>
          )}
          {errors > 0 && <span className="text-red-500">{errors} error{errors > 1 ? 's' : ''}</span>}
        </span>
      </div>
      <div className="h-1 rounded-full bg-gray-200 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${pct === 100 ? 'bg-emerald-500' : 'bg-brand'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ─── Main Sidebar Component ─── */

export default function DocumentSidebar({
  documents,
  allDocuments,
  selectedId,
  onSelect,
  onRemove,
  onAddDocument,
  onFileDrop,
  collapsed,
  onToggleCollapsed,
  searchTerm,
  onSearchChange,
  sortBy,
  onSortChange,
  filterStatus,
  onFilterStatusChange,
  filterType,
  onFilterTypeChange,
  groupingEnabled,
  groups = [],
  assignments = {},
  onAssignDocument,
  onCreateGroup,
  onRenameGroup,
  onDeleteGroup,
}: DocumentSidebarProps) {
  const [cardDragActive, setCardDragActive] = useState(false);
  const [showGroupManager, setShowGroupManager] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set(groups.map((g) => g.id)));
  const [showUngrouped, setShowUngrouped] = useState(true);
  const managerRef = useRef<HTMLDivElement>(null);

  // Track completion glow (Enhancement 4)
  const prevStatusRef = useRef<Map<string, string>>(new Map());
  const [animatingIds, setAnimatingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const newAnimating = new Set<string>();
    for (const doc of allDocuments) {
      const prev = prevStatusRef.current.get(doc.id);
      if (
        (doc.status === 'complete' || doc.status === 'needs-review') &&
        prev && prev !== 'complete' && prev !== 'needs-review'
      ) {
        newAnimating.add(doc.id);
      }
      prevStatusRef.current.set(doc.id, doc.status);
    }
    if (newAnimating.size > 0) {
      setAnimatingIds(prev => new Set([...prev, ...newAnimating]));
      setTimeout(() => {
        setAnimatingIds(prev => {
          const next = new Set(prev);
          for (const id of newAnimating) next.delete(id);
          return next;
        });
      }, 2000);
    }
  }, [allDocuments]);

  // Keep expanded groups in sync when new groups are created
  useEffect(() => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      for (const g of groups) {
        if (!next.has(g.id)) next.add(g.id);
      }
      return next;
    });
  }, [groups]);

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

  function handleDrag(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setCardDragActive(true);
    } else if (e.type === 'dragleave') {
      setCardDragActive(false);
    }
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setCardDragActive(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) onFileDrop(files);
  }

  // Detect unique statuses and document types for filter dropdowns
  const activeStatuses = useMemo(() => {
    const s = new Set(allDocuments.map((d) => d.status));
    return Array.from(s);
  }, [allDocuments]);

  const activeDocTypes = useMemo(() => {
    const t = new Set(allDocuments.map((d) => d.documentType).filter(Boolean) as DocumentType[]);
    return Array.from(t);
  }, [allDocuments]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const hasFilters = searchTerm || filterStatus !== 'all' || filterType !== 'all';

  /* ─── Collapsed State ─── */
  if (collapsed) {
    return (
      <div className="w-10 shrink-0 bg-white border-r border-gray-200 flex flex-col items-center py-3 gap-3">
        <button
          onClick={onToggleCollapsed}
          className="p-1.5 rounded-lg hover:bg-brand-light text-brand-gray/60 transition-colors"
          title="Expand sidebar"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <span className="text-[10px] text-gray-400 font-medium tabular-nums [writing-mode:vertical-lr] rotate-180">
          {allDocuments.length} docs
        </span>
      </div>
    );
  }

  /* ─── Expanded Sidebar ─── */
  return (
    <div className="w-[280px] shrink-0 bg-white border-r border-gray-200 flex flex-col h-full overflow-hidden transition-[width] duration-200">
      {/* Header: Add + Collapse */}
      <div className="px-3 pt-3 pb-2 border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={onAddDocument}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
              cardDragActive
                ? 'bg-brand/10 text-brand border border-brand/30'
                : 'bg-brand text-white hover:bg-brand/90'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Documents
          </button>
          <button
            onClick={onToggleCollapsed}
            className="p-1.5 rounded-lg hover:bg-brand-light text-brand-gray/60 transition-colors shrink-0"
            title="Collapse sidebar"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-gray-100 shrink-0">
        <div className="relative">
          <svg className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search documents..."
            className="w-full text-xs pl-7 pr-7 py-1.5 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50"
          />
          {searchTerm && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Sort & Filter */}
      <div className="px-3 py-1.5 border-b border-gray-100 flex items-center gap-1.5 shrink-0">
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SortBy)}
          className="text-[10px] text-gray-500 bg-transparent border border-gray-200 rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-brand/50 flex-1 min-w-0"
        >
          <option value="date">Sort: Added</option>
          <option value="name">Sort: Name</option>
          <option value="status">Sort: Status</option>
          <option value="type">Sort: Type</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => onFilterStatusChange(e.target.value)}
          className="text-[10px] text-gray-500 bg-transparent border border-gray-200 rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-brand/50 flex-1 min-w-0"
        >
          <option value="all">All Status</option>
          {activeStatuses.map((s) => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1).replace('-', ' ')}</option>
          ))}
        </select>
        {activeDocTypes.length > 1 && (
          <select
            value={filterType}
            onChange={(e) => onFilterTypeChange(e.target.value)}
            className="text-[10px] text-gray-500 bg-transparent border border-gray-200 rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-brand/50 flex-1 min-w-0"
          >
            <option value="all">All Types</option>
            {activeDocTypes.map((t) => (
              <option key={t} value={t}>{DOCUMENT_TYPE_LABELS[t]}</option>
            ))}
          </select>
        )}
        {hasFilters && (
          <button
            onClick={() => { onSearchChange(''); onFilterStatusChange('all'); onFilterTypeChange('all'); }}
            className="p-1 rounded text-gray-400 hover:text-brand hover:bg-brand/5 transition-colors shrink-0"
            title="Clear filters"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Batch Status */}
      <BatchStatus documents={allDocuments} />

      {/* Group Manager Toggle */}
      {groupingEnabled && onCreateGroup && onRenameGroup && onDeleteGroup && (
        <div className="px-3 py-1.5 border-b border-gray-100 shrink-0 relative" ref={managerRef}>
          <button
            onClick={() => setShowGroupManager(!showGroupManager)}
            className="text-[10px] font-medium text-brand-gray/60 hover:text-brand flex items-center gap-1 transition-colors"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            Manage Groups
          </button>
          {showGroupManager && (
            <div className="absolute top-full left-3 mt-1 z-30">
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
      )}

      {/* Document List */}
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
        {documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
            {hasFilters ? (
              <>
                <p className="text-xs text-gray-500">No documents match filters</p>
                <button
                  onClick={() => { onSearchChange(''); onFilterStatusChange('all'); onFilterTypeChange('all'); }}
                  className="text-[11px] text-brand mt-1 hover:underline"
                >
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <svg className="w-8 h-8 text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-xs text-gray-500">No documents yet</p>
                <p className="text-[10px] text-gray-400 mt-0.5">Drop files or click Add Documents</p>
              </>
            )}
          </div>
        ) : groupingEnabled ? (
          /* Grouped document list */
          <div>
            {groups.map((group) => {
              const groupDocs = documents.filter((d) => assignments[d.id] === group.id);
              const isExpanded = expandedGroups.has(group.id);

              return (
                <div key={group.id}>
                  <button
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center gap-1.5 px-3 py-2 bg-brand-light/50 hover:bg-brand-light transition-colors"
                  >
                    <svg className={`w-3 h-3 text-gray-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    <svg className="w-3 h-3 text-brand/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                    <span className="text-[10px] font-semibold text-brand-gray/60 uppercase tracking-wider truncate">
                      {group.name}
                    </span>
                    <span className="text-[10px] text-gray-400 shrink-0">({groupDocs.length})</span>
                  </button>
                  {isExpanded && groupDocs.map((doc) => (
                    <SidebarItem
                      key={doc.id}
                      doc={doc}
                      isSelected={doc.id === selectedId}
                      justCompleted={animatingIds.has(doc.id)}
                      onSelect={onSelect}
                      onRemove={onRemove}
                      groupingEnabled
                      groups={groups}
                      currentGroupId={group.id}
                      onAssign={onAssignDocument}
                    />
                  ))}
                  {isExpanded && groupDocs.length === 0 && (
                    <p className="text-[10px] text-gray-400 italic px-6 py-2">No documents</p>
                  )}
                </div>
              );
            })}

            {/* Ungrouped Section */}
            {(() => {
              const ungroupedDocs = documents.filter((d) => !assignments[d.id]);
              if (ungroupedDocs.length === 0 && groups.length > 0) return null;
              return (
                <div>
                  <button
                    onClick={() => setShowUngrouped(!showUngrouped)}
                    className="w-full flex items-center gap-1.5 px-3 py-2 bg-brand-light/50 hover:bg-brand-light transition-colors"
                  >
                    <svg className={`w-3 h-3 text-gray-400 transition-transform ${showUngrouped ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                      Ungrouped
                    </span>
                    <span className="text-[10px] text-gray-400 shrink-0">({ungroupedDocs.length})</span>
                  </button>
                  {showUngrouped && ungroupedDocs.map((doc) => (
                    <SidebarItem
                      key={doc.id}
                      doc={doc}
                      isSelected={doc.id === selectedId}
                      justCompleted={animatingIds.has(doc.id)}
                      onSelect={onSelect}
                      onRemove={onRemove}
                      groupingEnabled
                      groups={groups}
                      currentGroupId={null}
                      onAssign={onAssignDocument}
                    />
                  ))}
                </div>
              );
            })()}
          </div>
        ) : (
          /* Flat document list */
          <div>
            {documents.map((doc) => (
              <SidebarItem
                key={doc.id}
                doc={doc}
                isSelected={doc.id === selectedId}
                justCompleted={animatingIds.has(doc.id)}
                onSelect={onSelect}
                onRemove={onRemove}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
