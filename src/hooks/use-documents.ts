'use client';

import { useState, useCallback, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { DocumentRecord, ExtractionResult } from '@/lib/types/documents';

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedDocument = useMemo(
    () => documents.find((d) => d.id === selectedId) || null,
    [documents, selectedId]
  );

  const addDocument = useCallback(
    (fileName: string, fileType: string, fileUrl: string) => {
      const id = uuidv4();
      const doc: DocumentRecord = {
        id,
        fileName,
        fileType,
        documentType: null,
        status: 'queued',
        fileUrl,
        extractedData: null,
      };
      setDocuments((prev) => [...prev, doc]);
      return id;
    },
    []
  );

  const updateDocument = useCallback(
    (id: string, updates: Partial<DocumentRecord>) => {
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, ...updates } : doc))
      );
    },
    []
  );

  const updateExtractedField = useCallback(
    (id: string, fieldKey: string, value: string) => {
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id !== id || !doc.extractedData) return doc;
          return {
            ...doc,
            extractedData: {
              ...doc.extractedData,
              [fieldKey]: value,
            } as ExtractionResult,
          };
        })
      );
    },
    []
  );

  const updateTransaction = useCallback(
    (docId: string, txIndex: number, field: string, value: string) => {
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id !== docId || !doc.extractedData) return doc;
          const data = doc.extractedData as unknown as Record<string, unknown>;
          if (!Array.isArray(data.transactions)) return doc;
          const transactions = [...data.transactions];
          transactions[txIndex] = { ...transactions[txIndex], [field]: value };
          return {
            ...doc,
            extractedData: { ...doc.extractedData, transactions } as ExtractionResult,
          };
        })
      );
    },
    []
  );

  const updateLimitedPartner = useCallback(
    (docId: string, lpIndex: number, field: string, value: string) => {
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id !== docId || !doc.extractedData) return doc;
          const data = doc.extractedData as unknown as Record<string, unknown>;
          if (!Array.isArray(data.limitedPartners)) return doc;
          const limitedPartners = [...data.limitedPartners];
          limitedPartners[lpIndex] = { ...limitedPartners[lpIndex], [field]: value };
          return {
            ...doc,
            extractedData: { ...doc.extractedData, limitedPartners } as ExtractionResult,
          };
        })
      );
    },
    []
  );

  const updateAuditOverride = useCallback(
    (docId: string, lineIndex: number, status: 'approved' | 'rejected' | null) => {
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id !== docId) return doc;
          const overrides = { ...(doc.auditOverrides || {}) };
          if (status === null) {
            delete overrides[lineIndex];
          } else {
            overrides[lineIndex] = status;
          }
          return { ...doc, auditOverrides: overrides };
        })
      );
    },
    []
  );

  const removeDocument = useCallback(
    (id: string) => {
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
    },
    [selectedId]
  );

  return {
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
  };
}
