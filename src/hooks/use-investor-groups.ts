'use client';

import { useState, useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';

export interface InvestorGroup {
  id: string;
  name: string;
  createdAt: number;
}

interface InvestorGroupsState {
  groups: InvestorGroup[];
  /** Maps documentId -> groupId */
  assignments: Record<string, string>;
}

const STORAGE_KEY = 'gpfs-investor-groups';
const DEFAULTS: InvestorGroupsState = { groups: [], assignments: {} };

export function useInvestorGroups() {
  const [state, setState] = useState<InvestorGroupsState>(DEFAULTS);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setState(JSON.parse(stored) as InvestorGroupsState);
      }
    } catch {
      // Ignore parse errors
    }
    setIsLoaded(true);
  }, []);

  // Persist on change (after initial load)
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state, isLoaded]);

  const createGroup = useCallback((name: string) => {
    const id = uuidv4();
    setState((prev) => ({
      ...prev,
      groups: [...prev.groups, { id, name, createdAt: Date.now() }],
    }));
    return id;
  }, []);

  const renameGroup = useCallback((groupId: string, name: string) => {
    setState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id === groupId ? { ...g, name } : g
      ),
    }));
  }, []);

  const deleteGroup = useCallback((groupId: string) => {
    setState((prev) => {
      const newAssignments = { ...prev.assignments };
      for (const [docId, gId] of Object.entries(newAssignments)) {
        if (gId === groupId) delete newAssignments[docId];
      }
      return {
        groups: prev.groups.filter((g) => g.id !== groupId),
        assignments: newAssignments,
      };
    });
  }, []);

  const assignDocument = useCallback((docId: string, groupId: string | null) => {
    setState((prev) => {
      const newAssignments = { ...prev.assignments };
      if (groupId === null) {
        delete newAssignments[docId];
      } else {
        newAssignments[docId] = groupId;
      }
      return { ...prev, assignments: newAssignments };
    });
  }, []);

  const getGroupForDocument = useCallback(
    (docId: string): string | null => state.assignments[docId] ?? null,
    [state.assignments]
  );

  const getDocumentsInGroup = useCallback(
    (groupId: string): string[] =>
      Object.entries(state.assignments)
        .filter(([, gId]) => gId === groupId)
        .map(([docId]) => docId),
    [state.assignments]
  );

  return {
    groups: state.groups,
    assignments: state.assignments,
    isLoaded,
    createGroup,
    renameGroup,
    deleteGroup,
    assignDocument,
    getGroupForDocument,
    getDocumentsInGroup,
  };
}
