'use client';

import { useCallback, useRef, useState, useEffect, useMemo, DragEvent } from 'react';
import DocumentSidebar, { SortBy } from '@/components/document-sidebar';
import SideBySide from '@/components/results/side-by-side';
import SettingsPanel from '@/components/settings/settings-panel';
import ShortcutsHelp from '@/components/shortcuts-help';
import { useDocuments } from '@/hooks/use-documents';
import { useDefinitionLibrary } from '@/hooks/use-definition-library';
import { useSettings } from '@/hooks/use-settings';
import { useInvestorGroups } from '@/hooks/use-investor-groups';
import { useKeyboardShortcuts, ShortcutMap } from '@/hooks/use-keyboard-shortcuts';
import { DocumentType, DOCUMENT_TYPE_LABELS } from '@/lib/types/documents';
import { GroupCsvItem, generateGroupCsv, downloadCsv } from '@/lib/csv';
import { detectDocumentTypeHint } from '@/lib/extraction/detect-type';
import UploadToast, { Toast } from '@/components/upload-toast';

const MAX_CONCURRENT = 5;
const MAX_RETRIES = 5;
const RAMP_UP_THRESHOLD = 2;
const ACCEPTED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.docx', '.xlsx', '.xls'];
const MAX_FILES = 50;
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

interface QueueItem {
  docId: string;
  file: File;
}

interface CitationQueueItem {
  docId: string;
  documentType: string;
  data: Record<string, unknown>;
  attempt: number;
  skipFields?: string[];
  rawText?: string;
}

function filterValidFiles(files: File[]): { valid: File[]; rejected: { name: string; reason: string }[] } {
  const valid: File[] = [];
  const rejected: { name: string; reason: string }[] = [];
  for (const file of files) {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.includes(ext)) {
      rejected.push({ name: file.name, reason: `Unsupported file type (${ext})` });
    } else if (file.size > MAX_FILE_SIZE) {
      const sizeMB = Math.round(file.size / (1024 * 1024));
      rejected.push({ name: file.name, reason: `File too large (${sizeMB} MB, max 50 MB)` });
    } else {
      valid.push(file);
    }
  }
  return { valid, rejected };
}

export default function Home() {
  const {
    documents,
    selectedDocument,
    selectedId,
    setSelectedId,
    addDocument,
    updateDocument,
    updateExtractedField,
    updateTransaction,
    updateLimitedPartner,
    updateAuditOverride,
    removeDocument,
  } = useDocuments();

  const queueRef = useRef<QueueItem[]>([]);
  const activeRef = useRef(0);
  const concurrencyRef = useRef(MAX_CONCURRENT);
  const preLimitConcurrencyRef = useRef(MAX_CONCURRENT);
  const pausedUntilRef = useRef(0);
  const consecutiveSuccessRef = useRef(0);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileMapRef = useRef<Map<string, File>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cachedDefinitionsJsonRef = useRef<string>('');
  const citationQueueRef = useRef<CitationQueueItem[]>([]);
  const citationActiveRef = useRef(0);
  const citationPauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragCounterRef = useRef(0);

  // BUG-1 fix: Keep a ref to current documents so async callbacks avoid stale closures
  const documentsRef = useRef(documents);
  documentsRef.current = documents;

  const defLib = useDefinitionLibrary();
  const { settings, setInvestorGrouping, setSidebarCollapsed, setAIProvider, setAIModel } = useSettings();
  const investorGroups = useInvestorGroups();

  // Cache serialized definitions to avoid re-serializing per document in a batch
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cachedDefinitionsPayload = useMemo(() => JSON.stringify(defLib.getPayload()), [defLib.library]);
  useEffect(() => {
    cachedDefinitionsJsonRef.current = cachedDefinitionsPayload;
  }, [cachedDefinitionsPayload]);

  const [isPaused, setIsPaused] = useState(false);
  const [pauseSecondsLeft, setPauseSecondsLeft] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [showAllDoneBanner, setShowAllDoneBanner] = useState(false);
  const editTriggerRef = useRef<(() => void) | null>(null);
  const prevCompletedCountRef = useRef(0);

  // Enhanced drag state (Enhancement 5)
  const [dragInfo, setDragInfo] = useState<{ active: boolean; fileCount: number; hasInvalid: boolean }>({
    active: false, fileCount: 0, hasInvalid: false,
  });

  // Sidebar filter/sort state
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('date');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  const filteredDocuments = useMemo(() => {
    let docs = documents;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      docs = docs.filter((d) => d.fileName.toLowerCase().includes(term));
    }
    if (filterStatus !== 'all') {
      docs = docs.filter((d) => d.status === filterStatus);
    }
    if (filterType !== 'all') {
      docs = docs.filter((d) => d.documentType === filterType);
    }
    if (sortBy !== 'date') {
      docs = [...docs].sort((a, b) => {
        switch (sortBy) {
          case 'name': return a.fileName.localeCompare(b.fileName);
          case 'status': return a.status.localeCompare(b.status);
          case 'type': return (a.documentType || '').localeCompare(b.documentType || '');
          default: return 0;
        }
      });
    }
    return docs;
  }, [documents, searchTerm, filterStatus, filterType, sortBy]);

  // Countdown timer for pause display
  useEffect(() => {
    if (!isPaused) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((pausedUntilRef.current - Date.now()) / 1000));
      if (remaining <= 0) {
        setIsPaused(false);
        setPauseSecondsLeft(0);
      } else {
        setPauseSecondsLeft(remaining);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaused]);

  const processNext = useCallback(() => {
    const now = Date.now();
    if (pausedUntilRef.current > now) {
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = setTimeout(() => {
        pauseTimerRef.current = null;
        processNext();
        processCitationNext();
      }, pausedUntilRef.current - now);
      return;
    }

    while (activeRef.current < concurrencyRef.current && queueRef.current.length > 0) {
      const item = queueRef.current.shift()!;
      activeRef.current++;
      const typeHint = detectDocumentTypeHint(item.file.name);
      const extractionStart = Date.now();
      updateDocument(item.docId, {
        status: 'extracting',
        progressStage: 'Parsing document...',
        extractionStartedAt: extractionStart,
        progressSteps: [],
      });

      // ── Phase 1: Fast deterministic extraction (no AI) ──
      const phase1FormData = new FormData();
      phase1FormData.append('file', item.file);

      fetch('/api/extract-fast', { method: 'POST', body: phase1FormData })
        .then((res) => res.json())
        .then((phase1) => {
          const phase1DoneAt = Date.now();
          const phase1Duration = phase1DoneAt - extractionStart;

          // Show Phase 1 results immediately if we got data
          if (phase1.success && phase1.data && phase1.documentType) {
            const fieldSources: Record<string, 'deterministic'> = {};
            const fieldConfidence: Record<string, number> = {};
            for (const key of Object.keys(phase1.data)) {
              fieldSources[key] = 'deterministic';
              if (phase1.evidence?.[key]) {
                fieldConfidence[key] = phase1.evidence[key].confidence;
              }
            }
            const fieldCount = Object.keys(phase1.data).length;
            const typeLabel = DOCUMENT_TYPE_LABELS[phase1.documentType as DocumentType] || phase1.documentType;
            updateDocument(item.docId, {
              status: 'phase1',
              documentType: phase1.documentType as DocumentType,
              extractedData: phase1.data,
              rawText: phase1.rawText,
              fieldSources,
              fieldConfidence,
              aiStatus: 'loading',
              deterministicEvidence: phase1.evidence || undefined,
              validationIssues: phase1.validationIssues || undefined,
              progressStage: 'Extracting with AI...',
              progressSteps: [
                { label: 'Parsed document', durationMs: Math.round(phase1Duration * 0.3) },
                { label: `Detected: ${typeLabel}`, durationMs: Math.round(phase1Duration * 0.1) },
                { label: `Fast extraction: ${fieldCount} field${fieldCount !== 1 ? 's' : ''} found`, durationMs: Math.round(phase1Duration * 0.6) },
              ],
            });
          } else {
            const typeLabel = typeHint
              ? DOCUMENT_TYPE_LABELS[typeHint as DocumentType] || typeHint.replace(/-/g, ' ')
              : null;
            updateDocument(item.docId, {
              status: 'extracting',
              progressStage: 'Extracting with AI...',
              progressSteps: typeLabel
                ? [
                    { label: 'Parsed document', durationMs: Math.round(phase1Duration * 0.5) },
                    { label: `Detected: ${typeLabel}`, durationMs: Math.round(phase1Duration * 0.5) },
                  ]
                : [
                    { label: 'Parsed document', durationMs: phase1Duration },
                  ],
            });
          }

          // ── Phase 2: Full AI extraction ──
          const phase2StartAt = Date.now();
          const phase2FormData = new FormData();
          phase2FormData.append('file', item.file);
          phase2FormData.append('definitions', cachedDefinitionsJsonRef.current);
          // Pass Phase 1 document type to skip AI classification
          const docTypeForPhase2 = phase1.documentType || typeHint;
          if (docTypeForPhase2) phase2FormData.append('documentTypeHint', docTypeForPhase2);
          // Pass raw text to avoid re-parsing the PDF
          if (phase1.rawText) phase2FormData.append('rawText', phase1.rawText);
          // Pass AI provider settings
          phase2FormData.append('aiProvider', settings.aiProvider);
          if (settings.aiModel) phase2FormData.append('aiModel', settings.aiModel);

          return fetch('/api/extract', { method: 'POST', body: phase2FormData })
            .then((res) => res.json())
            .then((result) => {
              if (result.success) {
                const phase2Duration = Date.now() - phase2StartAt;
                const hasCitations = result.citations && !result.citationsFallbackNeeded;
                const hasValidationErrors = Array.isArray(result.validationIssues) &&
                  result.validationIssues.some((i: { severity: string }) => i.severity === 'error');
                const docStatus = hasValidationErrors ? 'needs-review' as const : 'complete' as const;

                // Build merged field sources: AI data overrides Phase 1 where applicable
                const mergedFieldSources: Record<string, 'deterministic' | 'ai'> = {};
                const dataRecord = result.data as Record<string, unknown>;
                for (const key of Object.keys(dataRecord)) {
                  mergedFieldSources[key] = 'ai';
                }
                // Mark Phase 1 high-confidence fields that AI didn't change
                if (phase1.data && phase1.evidence) {
                  for (const [key, evidence] of Object.entries(phase1.evidence as Record<string, { confidence: number }>)) {
                    if (evidence.confidence >= 0.85 && dataRecord[key] === phase1.data[key]) {
                      mergedFieldSources[key] = 'deterministic';
                    }
                  }
                }

                // Get existing steps and append AI completion step
                const currentDoc = documentsRef.current.find((d) => d.id === item.docId);
                const existingSteps = currentDoc?.progressSteps || [];

                updateDocument(item.docId, {
                  status: docStatus,
                  documentType: result.documentType as DocumentType,
                  extractedData: result.data,
                  rawText: result.rawText || phase1.rawText,
                  citations: result.citations || null,
                  transactionCitations: result.transactionCitations || null,
                  limitedPartnerCitations: result.limitedPartnerCitations || null,
                  citationsStatus: hasCitations ? 'complete' : 'pending',
                  progressStage: undefined,
                  validationIssues: result.validationIssues?.length > 0 ? result.validationIssues : undefined,
                  deterministicEvidence: result.deterministicEvidence || phase1.evidence || undefined,
                  deterministicCitationFields: result.deterministicCitationFields || undefined,
                  aiStatus: 'complete',
                  fieldSources: mergedFieldSources,
                  progressSteps: [...existingSteps, { label: 'AI extraction complete', durationMs: phase2Duration }],
                });
                consecutiveSuccessRef.current++;
                if (concurrencyRef.current < MAX_CONCURRENT) {
                  if (
                    consecutiveSuccessRef.current === 1 &&
                    preLimitConcurrencyRef.current > concurrencyRef.current
                  ) {
                    concurrencyRef.current = Math.min(
                      Math.max(2, Math.floor(preLimitConcurrencyRef.current * 0.75)),
                      MAX_CONCURRENT
                    );
                  } else if (consecutiveSuccessRef.current >= RAMP_UP_THRESHOLD) {
                    concurrencyRef.current = Math.min(concurrencyRef.current + 1, MAX_CONCURRENT);
                    consecutiveSuccessRef.current = 0;
                  }
                }
                if (!hasCitations) {
                  citationQueueRef.current.push({
                    docId: item.docId,
                    documentType: result.documentType as string,
                    data: result.data,
                    attempt: 0,
                    skipFields: result.deterministicCitationFields || undefined,
                    rawText: result.rawText || phase1.rawText || undefined,
                  });
                  setTimeout(() => processCitationNext(), 2000);
                }
              } else if (result.errorCode === 'BUDGET_EXCEEDED') {
                // Non-retryable: stop the entire queue
                const resetDate = result.resetDate
                  ? new Date(result.resetDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
                  : 'soon';
                const friendlyMsg = `The extraction service is temporarily unavailable and will refresh on ${resetDate}.`;
                updateDocument(item.docId, {
                  status: 'error',
                  error: `[SERVICE_REFRESH] ${friendlyMsg}`,
                  aiStatus: 'error',
                });
                // Drain the queue — mark all remaining queued docs with the same message
                while (queueRef.current.length > 0) {
                  const queued = queueRef.current.shift()!;
                  updateDocument(queued.docId, {
                    status: 'error',
                    error: `[SERVICE_REFRESH] ${friendlyMsg}`,
                    aiStatus: 'error',
                  });
                }
              } else if (result.errorCode === 'RATE_LIMITED') {
                consecutiveSuccessRef.current = 0;
                const currentRetries = (documentsRef.current.find((d) => d.id === item.docId)?.retryCount ?? 0) + 1;

                if (currentRetries >= MAX_RETRIES) {
                  updateDocument(item.docId, {
                    status: 'error',
                    error: `Rate limited after ${MAX_RETRIES} retries`,
                    retryCount: currentRetries,
                    aiStatus: 'error',
                  });
                } else {
                  updateDocument(item.docId, {
                    status: 'rate-limited',
                    retryCount: currentRetries,
                    aiStatus: 'error',
                  });
                  queueRef.current.unshift(item);
                  preLimitConcurrencyRef.current = concurrencyRef.current;
                  concurrencyRef.current = Math.max(1, Math.floor(concurrencyRef.current / 2));
                  const retryAfterMs = (result.retryAfter || 30) * 1000;
                  pausedUntilRef.current = Date.now() + retryAfterMs;
                  setIsPaused(true);
                  setPauseSecondsLeft(Math.ceil(retryAfterMs / 1000));
                }
              } else {
                // AI failed but Phase 1 data may still be useful
                if (phase1.success && phase1.data) {
                  updateDocument(item.docId, {
                    status: 'needs-review',
                    aiStatus: 'error',
                    progressStage: undefined,
                    error: `AI refinement failed: ${result.error || 'Unknown error'}. Showing deterministic results only.`,
                  });
                } else {
                  updateDocument(item.docId, {
                    status: 'error',
                    error: result.error || 'Extraction failed',
                    aiStatus: 'error',
                  });
                }
              }
            });
        })
        .catch((err) => {
          updateDocument(item.docId, {
            status: 'error',
            error: err instanceof Error ? err.message : 'Network error',
            aiStatus: 'error',
          });
        })
        .finally(() => {
          activeRef.current--;
          processNext();
          processCitationNext();
        });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updateDocument]);

  const processCitationNext = useCallback(() => {
    const now = Date.now();

    // Respect the global rate-limit pause
    if (pausedUntilRef.current > now) {
      if (citationPauseTimerRef.current) clearTimeout(citationPauseTimerRef.current);
      citationPauseTimerRef.current = setTimeout(() => {
        citationPauseTimerRef.current = null;
        processCitationNext();
      }, pausedUntilRef.current - now);
      return;
    }

    // Allow up to 2 concurrent citation requests; rate limiter handles API throttling
    if (citationActiveRef.current >= 2 || citationQueueRef.current.length === 0) return;

    const item = citationQueueRef.current.shift()!;
    citationActiveRef.current++;

    const file = fileMapRef.current.get(item.docId);
    if (!file) {
      updateDocument(item.docId, { citationsStatus: 'error' });
      citationActiveRef.current--;
      processCitationNext();
      return;
    }

    updateDocument(item.docId, { citationsStatus: 'loading' });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', item.documentType);
    formData.append('data', JSON.stringify(item.data));
    formData.append('definitions', cachedDefinitionsJsonRef.current);
    if (item.skipFields && item.skipFields.length > 0) {
      formData.append('skipFields', JSON.stringify(item.skipFields));
    }
    if (item.rawText) {
      formData.append('rawText', item.rawText);
    }
    // Pass AI provider settings
    formData.append('aiProvider', settings.aiProvider);
    if (settings.aiModel) formData.append('aiModel', settings.aiModel);

    const MAX_CITATION_RETRIES = 4;

    fetch('/api/extract-citations', { method: 'POST', body: formData })
      .then((res) => res.json())
      .then((result) => {
        if (result.success) {
          updateDocument(item.docId, {
            citations: result.citations || null,
            transactionCitations: result.transactionCitations || null,
            limitedPartnerCitations: result.limitedPartnerCitations || null,
            citationsStatus: 'complete',
          });
        } else if (result.errorCode === 'BUDGET_EXCEEDED') {
          // Non-retryable — silently mark citations as unavailable
          updateDocument(item.docId, { citationsStatus: 'error' });
          // Drain citation queue too
          while (citationQueueRef.current.length > 0) {
            const queued = citationQueueRef.current.shift()!;
            updateDocument(queued.docId, { citationsStatus: 'error' });
          }
        } else if (result.errorCode === 'RATE_LIMITED' && item.attempt < MAX_CITATION_RETRIES) {
          const retryAfterMs = (result.retryAfter || 15) * 1000;
          const newPauseUntil = Date.now() + retryAfterMs;
          if (newPauseUntil > pausedUntilRef.current) {
            pausedUntilRef.current = newPauseUntil;
            setIsPaused(true);
            setPauseSecondsLeft(Math.ceil(retryAfterMs / 1000));
          }
          citationQueueRef.current.unshift({ ...item, attempt: item.attempt + 1 });
        } else {
          console.error('Citation extraction failed:', result.error);
          updateDocument(item.docId, { citationsStatus: 'error' });
        }
      })
      .catch((err) => {
        console.error('Citation fetch error:', err);
        if (item.attempt < 1) {
          citationQueueRef.current.unshift({ ...item, attempt: item.attempt + 1 });
        } else {
          updateDocument(item.docId, { citationsStatus: 'error' });
        }
      })
      .finally(() => {
        citationActiveRef.current--;
        processCitationNext();
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updateDocument]);

  const handleUpload = useCallback(
    (files: File[]) => {
      const { valid, rejected } = filterValidFiles(files);
      const accepted = valid.slice(0, MAX_FILES);

      // Show toast for rejected files
      if (rejected.length > 0) {
        const message = rejected.length <= 2
          ? rejected.map((r) => `${r.name}: ${r.reason}`).join('\n')
          : `${rejected.length} files skipped (unsupported type or too large)`;
        setToasts((prev) => [...prev, { id: crypto.randomUUID(), message, type: 'warning' }]);
      }

      if (accepted.length === 0) return;

      const entries: QueueItem[] = [];
      for (const file of accepted) {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        const fileUrl = URL.createObjectURL(file);
        const docId = addDocument(file.name, ext, fileUrl);
        entries.push({ docId, file });
        fileMapRef.current.set(docId, file);
      }

      if (entries.length > 0 && !selectedId) {
        setSelectedId(entries[0].docId);
      }

      queueRef.current.push(...entries);
      processNext();
    },
    [addDocument, selectedId, setSelectedId, processNext]
  );

  const handleRetry = useCallback(
    (docId: string) => {
      const file = fileMapRef.current.get(docId);
      if (!file) return;
      updateDocument(docId, {
        status: 'queued',
        error: undefined,
        retryCount: 0,
        extractedData: null,
        citations: null,
        transactionCitations: null,
        limitedPartnerCitations: null,
        validationIssues: undefined,
        deterministicEvidence: undefined,
        fieldSources: undefined,
        fieldConfidence: undefined,
        progressSteps: [],
        progressStage: undefined,
        citationsStatus: undefined,
        aiStatus: undefined,
        deterministicCitationFields: undefined,
        rawText: undefined,
      });
      queueRef.current.push({ docId, file });
      processNext();
    },
    [updateDocument, processNext]
  );

  const handleRetryCitations = useCallback(
    (docId: string) => {
      const doc = documents.find((d) => d.id === docId);
      if (!doc || !doc.documentType || !doc.extractedData) return;
      updateDocument(docId, { citationsStatus: 'pending' });
      citationQueueRef.current.push({
        docId,
        documentType: doc.documentType,
        data: doc.extractedData as unknown as Record<string, unknown>,
        attempt: 0,
        skipFields: doc.deterministicCitationFields || undefined,
        rawText: doc.rawText || undefined,
      });
      processCitationNext();
    },
    [documents, updateDocument, processCitationNext]
  );

  const handleRemoveDocument = useCallback(
    (docId: string) => {
      // Revoke blob URL to free memory
      const doc = documentsRef.current.find((d) => d.id === docId);
      if (doc?.fileUrl) {
        URL.revokeObjectURL(doc.fileUrl);
      }
      citationQueueRef.current = citationQueueRef.current.filter((item) => item.docId !== docId);
      fileMapRef.current.delete(docId);
      removeDocument(docId);
    },
    [removeDocument]
  );

  const triggerFileInput = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length > 0) handleUpload(files);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [handleUpload]
  );

  // Global drag-and-drop with enhanced feedback (Enhancement 5)
  function handleDrag(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter') {
      dragCounterRef.current++;
      const items = Array.from(e.dataTransfer?.items || []);
      const fileCount = items.filter(i => i.kind === 'file').length || 1;
      const validMimes = [
        'application/pdf', 'image/png', 'image/jpeg',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
      ];
      const hasInvalid = items.some(item => {
        if (item.kind !== 'file') return false;
        return item.type && !validMimes.includes(item.type);
      });
      setDragInfo({ active: true, fileCount, hasInvalid });
    } else if (e.type === 'dragleave') {
      dragCounterRef.current--;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setDragInfo(prev => ({ ...prev, active: false }));
      }
    }
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setDragInfo({ active: false, fileCount: 0, hasInvalid: false });
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) handleUpload(files);
  }

  const handleMarkReviewed = useCallback(
    (docId: string) => {
      updateDocument(docId, { status: 'complete' });
    },
    [updateDocument]
  );

  const handleFieldChange = useCallback(
    (fieldKey: string, value: string) => {
      if (selectedId) updateExtractedField(selectedId, fieldKey, value);
    },
    [selectedId, updateExtractedField]
  );

  const handleTransactionChange = useCallback(
    (txIndex: number, field: string, value: string) => {
      if (selectedId) updateTransaction(selectedId, txIndex, field, value);
    },
    [selectedId, updateTransaction]
  );

  const handleLimitedPartnerChange = useCallback(
    (lpIndex: number, field: string, value: string) => {
      if (selectedId) updateLimitedPartner(selectedId, lpIndex, field, value);
    },
    [selectedId, updateLimitedPartner]
  );

  const handleAuditOverrideChange = useCallback(
    (lineIndex: number, status: 'approved' | 'rejected' | null) => {
      if (selectedId) updateAuditOverride(selectedId, lineIndex, status);
    },
    [selectedId, updateAuditOverride]
  );

  // Undo toast handler (Enhancement 2)
  const handleShowUndoToast = useCallback((message: string, undoFn: () => void) => {
    const id = crypto.randomUUID();
    setToasts(prev => [...prev, { id, message, type: 'undo' as const, onUndo: undoFn }]);
  }, []);

  // Edit trigger callback for keyboard shortcut (Enhancement 3)
  const handleEditTriggerReady = useCallback((trigger: (() => void) | null) => {
    editTriggerRef.current = trigger;
  }, []);

  const completedDocs = documents.filter(
    (d) => (d.status === 'complete' || d.status === 'needs-review') && d.extractedData && d.documentType
  );
  const extractingCount = documents.filter((d) => d.status === 'extracting').length;
  const queuedCount = documents.filter((d) => d.status === 'queued').length;
  const rateLimitedCount = documents.filter((d) => d.status === 'rate-limited').length;

  // Batch completion detection (Enhancement 4)
  useEffect(() => {
    const total = documents.length;
    const completed = documents.filter(d => d.status === 'complete' || d.status === 'needs-review').length;
    const prevCompleted = prevCompletedCountRef.current;
    prevCompletedCountRef.current = completed;

    if (total >= 2 && completed === total && prevCompleted < total) {
      setShowAllDoneBanner(true);
      setTimeout(() => setShowAllDoneBanner(false), 4000);
    }
  }, [documents]);

  // Keyboard shortcuts (Enhancement 3)
  const shortcuts = useMemo<ShortcutMap>(() => {
    const isModalOpen = isSettingsOpen || showShortcutsHelp;
    return {
      'j': {
        handler: () => {
          const idx = filteredDocuments.findIndex(d => d.id === selectedId);
          const next = idx < filteredDocuments.length - 1 ? idx + 1 : idx;
          if (filteredDocuments[next]) setSelectedId(filteredDocuments[next].id);
        },
        enabled: !isModalOpen,
      },
      'down': {
        handler: () => {
          const idx = filteredDocuments.findIndex(d => d.id === selectedId);
          const next = idx < filteredDocuments.length - 1 ? idx + 1 : idx;
          if (filteredDocuments[next]) setSelectedId(filteredDocuments[next].id);
        },
        enabled: !isModalOpen,
      },
      'k': {
        handler: () => {
          const idx = filteredDocuments.findIndex(d => d.id === selectedId);
          const prev = idx > 0 ? idx - 1 : 0;
          if (filteredDocuments[prev]) setSelectedId(filteredDocuments[prev].id);
        },
        enabled: !isModalOpen,
      },
      'up': {
        handler: () => {
          const idx = filteredDocuments.findIndex(d => d.id === selectedId);
          const prev = idx > 0 ? idx - 1 : 0;
          if (filteredDocuments[prev]) setSelectedId(filteredDocuments[prev].id);
        },
        enabled: !isModalOpen,
      },
      'e': {
        handler: () => { editTriggerRef.current?.(); },
        enabled: !isModalOpen,
      },
      'r': {
        handler: () => {
          if (selectedId && selectedDocument?.status === 'error') handleRetry(selectedId);
        },
        enabled: !isModalOpen,
      },
      'delete': {
        handler: () => {
          if (selectedId && window.confirm('Remove this document?')) handleRemoveDocument(selectedId);
        },
        enabled: !isModalOpen,
      },
      'backspace': {
        handler: () => {
          if (selectedId && window.confirm('Remove this document?')) handleRemoveDocument(selectedId);
        },
        enabled: !isModalOpen,
      },
      '?': {
        handler: () => setShowShortcutsHelp(prev => !prev),
        enabled: !isSettingsOpen,
      },
      'mod+e': {
        handler: () => {
          if (selectedDocument?.extractedData && selectedDocument.documentType) {
            // Trigger CSV export for current doc — dispatch click on the export button
            const btn = document.querySelector('[data-csv-export]') as HTMLButtonElement;
            btn?.click();
          }
        },
        enabled: !isModalOpen,
      },
      'mod+shift+e': {
        handler: () => {
          if (completedDocs.length >= 2) {
            const items: GroupCsvItem[] = completedDocs.map(d => ({
              fileName: d.fileName, data: d.extractedData!, documentType: d.documentType!,
            }));
            const csv = generateGroupCsv(items, defLib.fieldLabels, defLib.documentFields);
            downloadCsv(csv, 'all_extracted_data.csv');
          }
        },
        enabled: !isModalOpen,
      },
      'escape': {
        handler: () => {
          if (showShortcutsHelp) setShowShortcutsHelp(false);
          else if (isSettingsOpen) setIsSettingsOpen(false);
        },
      },
    };
  }, [isSettingsOpen, showShortcutsHelp, filteredDocuments, selectedId, selectedDocument, setSelectedId, handleRetry, handleRemoveDocument, completedDocs, defLib.fieldLabels, defLib.documentFields]);

  useKeyboardShortcuts(shortcuts);

  return (
    <div
      className="min-h-screen bg-white"
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
    >
      {/* Enhanced drag overlay (Enhancement 5) */}
      {dragInfo.active && (
        <div className="fixed inset-0 z-[100] pointer-events-none">
          <div className={`absolute inset-0 ${dragInfo.hasInvalid ? 'bg-red-500/5' : 'bg-brand/5'}`} />
          <svg className="absolute inset-2" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect
              x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)"
              rx="12"
              stroke={dragInfo.hasInvalid ? '#ef4444' : '#dc6d2c'}
              strokeWidth="3"
              strokeDasharray="8 8"
              className="animate-[marching-ants_0.4s_linear_infinite]"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="bg-white rounded-xl px-8 py-6 shadow-2xl text-center">
              {dragInfo.hasInvalid ? (
                <>
                  <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
                    <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-red-600">Some files are unsupported</p>
                  <p className="text-xs text-gray-400 mt-1">Supported: PDF, PNG, JPEG, DOCX, XLSX</p>
                </>
              ) : (
                <>
                  <svg className="w-12 h-12 text-brand mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="text-sm font-medium text-gray-700">Drop to upload</p>
                  {dragInfo.fileCount > 0 && (
                    <span className="inline-flex items-center mt-2 bg-brand/10 text-brand text-xs font-semibold px-2.5 py-1 rounded-full">
                      {dragInfo.fileCount} file{dragInfo.fileCount > 1 ? 's' : ''}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Batch completion celebration (Enhancement 4) */}
      {showAllDoneBanner && (
        <>
          <div className="fixed inset-0 z-[90] pointer-events-none overflow-hidden">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 rounded-sm animate-[confetti-fall_2.5s_ease-in_forwards]"
                style={{
                  left: `${8 + i * 7.5}%`,
                  backgroundColor: ['#dc6d2c', '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'][i % 6],
                  animationDelay: `${i * 80}ms`,
                  top: '-8px',
                }}
              />
            ))}
          </div>
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[95] animate-[banner-enter_0.3s_ease-out] pointer-events-none">
            <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg px-4 py-2 shadow-lg">
              <svg className="w-4 h-4 animate-[checkmark-pop_0.4s_ease-out]" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium">All documents processed</span>
            </div>
          </div>
        </>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS.join(',')}
        onChange={handleFileSelect}
        className="hidden"
        multiple
      />

      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="px-3 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* Company logo */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/gpfs-logo.png" alt="GP Fund Solutions" className="w-7 h-7" />
            <h1 className="text-sm font-semibold text-brand-gray tracking-tight">
              <span className="hidden sm:inline">GP Fund Solutions Data Extractor</span>
              <span className="sm:hidden">GPFS Extractor</span>
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Status indicators (compact) */}
            {(extractingCount > 0 || queuedCount > 0 || rateLimitedCount > 0 || isPaused) && (
              <div className="flex items-center gap-2 text-xs text-gray-400 mr-2">
                <div className="hidden sm:flex items-center gap-2">
                  {extractingCount > 0 && (
                    <span className="flex items-center gap-1">
                      <svg className="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      {extractingCount}
                    </span>
                  )}
                  {queuedCount > 0 && <span>{queuedCount} queued</span>}
                </div>
                {isPaused && (
                  <span className="text-amber-500">Paused {pauseSecondsLeft}s</span>
                )}
              </div>
            )}

            {/* Export All button */}
            {completedDocs.length >= 2 && (
              <button
                onClick={() => {
                  const items: GroupCsvItem[] = completedDocs.map((d) => ({
                    fileName: d.fileName,
                    data: d.extractedData!,
                    documentType: d.documentType!,
                  }));
                  const csv = generateGroupCsv(items, defLib.fieldLabels, defLib.documentFields);
                  downloadCsv(csv, 'all_extracted_data.csv');
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-brand bg-brand/5 border border-brand/20 rounded-lg hover:bg-brand/10 transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="hidden sm:inline">Export All</span>
                <span className="bg-brand/10 text-brand text-[10px] font-semibold px-1.5 py-0.5 rounded">{completedDocs.length}</span>
              </button>
            )}

            {/* Settings gear */}
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-1.5 rounded-lg hover:bg-brand-light text-brand-gray/60 transition-colors"
              aria-label="Settings"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="flex h-[calc(100vh-57px)] overflow-hidden">
        {/* Document Sidebar */}
        <DocumentSidebar
          documents={filteredDocuments}
          allDocuments={documents}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onRemove={handleRemoveDocument}
          onAddDocument={triggerFileInput}
          onFileDrop={handleUpload}
          collapsed={settings.sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed(!settings.sidebarCollapsed)}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          sortBy={sortBy}
          onSortChange={setSortBy}
          filterStatus={filterStatus}
          onFilterStatusChange={setFilterStatus}
          filterType={filterType}
          onFilterTypeChange={setFilterType}
          groupingEnabled={settings.investorGroupingEnabled}
          groups={investorGroups.groups}
          assignments={investorGroups.assignments}
          onAssignDocument={investorGroups.assignDocument}
          onCreateGroup={investorGroups.createGroup}
          onRenameGroup={investorGroups.renameGroup}
          onDeleteGroup={investorGroups.deleteGroup}
        />

        {/* Results */}
        <div className="flex-1 min-w-0 overflow-hidden p-3">
          <SideBySide
            document={selectedDocument ?? null}
            onFieldChange={handleFieldChange}
            onTransactionChange={handleTransactionChange}
            onLimitedPartnerChange={handleLimitedPartnerChange}
            onAuditOverrideChange={handleAuditOverrideChange}
            onRetry={handleRetry}
            onRemove={handleRemoveDocument}
            onRetryCitations={handleRetryCitations}
            onMarkReviewed={handleMarkReviewed}
            isPaused={isPaused}
            pauseSecondsLeft={pauseSecondsLeft}
            maxRetries={MAX_RETRIES}
            fieldLabels={defLib.fieldLabels}
            documentFields={defLib.documentFields}
            onShowUndoToast={handleShowUndoToast}
            onEditTriggerReady={handleEditTriggerReady}
            groupName={
              selectedDocument && settings.investorGroupingEnabled
                ? investorGroups.groups.find(
                    (g) => g.id === investorGroups.assignments[selectedDocument.id]
                  )?.name ?? null
                : null
            }
            groupDocuments={
              selectedDocument && settings.investorGroupingEnabled && investorGroups.assignments[selectedDocument.id]
                ? documents
                    .filter(
                      (d) =>
                        d.status === 'complete' &&
                        d.extractedData &&
                        d.documentType &&
                        investorGroups.assignments[d.id] === investorGroups.assignments[selectedDocument.id]
                    )
                    .map((d) => ({
                      fileName: d.fileName,
                      data: d.extractedData!,
                      documentType: d.documentType!,
                    } as GroupCsvItem))
                : null
            }
          />
        </div>
      </main>

      {/* Upload feedback toasts */}
      <UploadToast toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

      {/* Keyboard shortcuts help (Enhancement 3) */}
      <ShortcutsHelp isOpen={showShortcutsHelp} onClose={() => setShowShortcutsHelp(false)} />

      {/* Settings Panel */}
      <SettingsPanel
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        library={defLib.library}
        investorGroupingEnabled={settings.investorGroupingEnabled}
        onToggleInvestorGrouping={setInvestorGrouping}
        aiProvider={settings.aiProvider}
        aiModel={settings.aiModel}
        onChangeProvider={setAIProvider}
        onChangeModel={setAIModel}
        onUpdateFieldLabel={defLib.updateFieldLabel}
        onUpdateFieldDescription={defLib.updateFieldDescription}
        onUpdateContextNote={defLib.updateContextNote}
        onAddField={defLib.addField}
        onRemoveField={defLib.removeField}
        onAddAlias={defLib.addAlias}
        onRemoveAlias={defLib.removeAlias}
        onResetToDefaults={defLib.resetToDefaults}
        onResetDocumentType={defLib.resetDocumentType}
      />
    </div>
  );
}
