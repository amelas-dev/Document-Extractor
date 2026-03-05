'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  DefinitionLibrary,
  FieldDefinition,
  DefinitionLibraryPayload,
} from '@/lib/types/definitions';
import { getDefaultDefinitions } from '@/lib/definitions/defaults';

const STORAGE_KEY = 'gpfs-definition-library';

/**
 * Merges stored user customizations on top of fresh defaults.
 * - Preserves user-edited labels, descriptions, aliases
 * - Preserves user-added (isCustom) fields
 * - Adds any new default fields that were introduced since the user last saved
 * - Removes any default fields that were removed from code (unless user customized them)
 */
function mergeWithDefaults(
  stored: DefinitionLibrary,
  defaults: DefinitionLibrary
): DefinitionLibrary {
  const merged: DefinitionLibrary = {
    version: defaults.version,
    documentTypes: {},
  };

  // Process all document types from defaults
  for (const [typeKey, defaultDef] of Object.entries(defaults.documentTypes)) {
    const storedDef = stored.documentTypes[typeKey];

    if (!storedDef) {
      // New document type added in code — use defaults
      merged.documentTypes[typeKey] = defaultDef;
      continue;
    }

    // Build a map of stored fields by key for quick lookup
    const storedFieldMap = new Map<string, FieldDefinition>();
    for (const field of storedDef.fields) {
      storedFieldMap.set(field.key, field);
    }

    // Start with default fields in default order, applying stored overrides
    const mergedFields: FieldDefinition[] = [];
    const processedKeys = new Set<string>();

    for (const defaultField of defaultDef.fields) {
      const storedField = storedFieldMap.get(defaultField.key);
      if (storedField) {
        // User has this field — use their version
        mergedFields.push(storedField);
      } else {
        // New default field — add it
        mergedFields.push(defaultField);
      }
      processedKeys.add(defaultField.key);
    }

    // Append only user-added custom fields that aren't in defaults.
    // Non-custom stored fields that are no longer in defaults are dropped
    // (e.g., old PN fields like "maker", "payee" after schema expansion).
    for (const storedField of storedDef.fields) {
      if (!processedKeys.has(storedField.key) && storedField.isCustom) {
        mergedFields.push(storedField);
      }
    }

    merged.documentTypes[typeKey] = {
      type: typeKey,
      label: storedDef.label, // Preserve user's label for the doc type
      fields: mergedFields,
    };
  }

  return merged;
}

export function useDefinitionLibrary() {
  const [library, setLibrary] = useState<DefinitionLibrary>(getDefaultDefinitions);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as DefinitionLibrary;
        const defaults = getDefaultDefinitions();
        setLibrary(mergeWithDefaults(parsed, defaults));
      }
    } catch (e) {
      console.warn('Failed to load definition library from localStorage:', e);
    }
    setIsLoaded(true);
  }, []);

  // Save to localStorage whenever library changes (debounced to avoid blocking main thread)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
      } catch (e) {
        console.warn('Failed to save definition library to localStorage:', e);
      }
    }, 500);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [library, isLoaded]);

  // --- Mutation methods ---

  const updateFieldLabel = useCallback(
    (docType: string, fieldKey: string, newLabel: string) => {
      setLibrary((prev) => {
        const def = prev.documentTypes[docType];
        if (!def) return prev;
        return {
          ...prev,
          documentTypes: {
            ...prev.documentTypes,
            [docType]: {
              ...def,
              fields: def.fields.map((f) =>
                f.key === fieldKey ? { ...f, label: newLabel } : f
              ),
            },
          },
        };
      });
    },
    []
  );

  const updateFieldDescription = useCallback(
    (docType: string, fieldKey: string, newDescription: string) => {
      setLibrary((prev) => {
        const def = prev.documentTypes[docType];
        if (!def) return prev;
        return {
          ...prev,
          documentTypes: {
            ...prev.documentTypes,
            [docType]: {
              ...def,
              fields: def.fields.map((f) =>
                f.key === fieldKey ? { ...f, description: newDescription } : f
              ),
            },
          },
        };
      });
    },
    []
  );

  const updateContextNote = useCallback(
    (docType: string, fieldKey: string, newContextNote: string) => {
      setLibrary((prev) => {
        const def = prev.documentTypes[docType];
        if (!def) return prev;
        return {
          ...prev,
          documentTypes: {
            ...prev.documentTypes,
            [docType]: {
              ...def,
              fields: def.fields.map((f) =>
                f.key === fieldKey ? { ...f, contextNote: newContextNote } : f
              ),
            },
          },
        };
      });
    },
    []
  );

  const addField = useCallback(
    (docType: string, field: FieldDefinition) => {
      setLibrary((prev) => {
        const def = prev.documentTypes[docType];
        if (!def) return prev;
        // Prevent duplicate keys
        if (def.fields.some((f) => f.key === field.key)) return prev;
        return {
          ...prev,
          documentTypes: {
            ...prev.documentTypes,
            [docType]: {
              ...def,
              fields: [...def.fields, { ...field, isCustom: true }],
            },
          },
        };
      });
    },
    []
  );

  const removeField = useCallback(
    (docType: string, fieldKey: string) => {
      setLibrary((prev) => {
        const def = prev.documentTypes[docType];
        if (!def) return prev;
        return {
          ...prev,
          documentTypes: {
            ...prev.documentTypes,
            [docType]: {
              ...def,
              fields: def.fields.filter((f) => f.key !== fieldKey),
            },
          },
        };
      });
    },
    []
  );

  const addAlias = useCallback(
    (docType: string, fieldKey: string, alias: string) => {
      setLibrary((prev) => {
        const def = prev.documentTypes[docType];
        if (!def) return prev;
        return {
          ...prev,
          documentTypes: {
            ...prev.documentTypes,
            [docType]: {
              ...def,
              fields: def.fields.map((f) =>
                f.key === fieldKey && !f.aliases.includes(alias)
                  ? { ...f, aliases: [...f.aliases, alias] }
                  : f
              ),
            },
          },
        };
      });
    },
    []
  );

  const removeAlias = useCallback(
    (docType: string, fieldKey: string, alias: string) => {
      setLibrary((prev) => {
        const def = prev.documentTypes[docType];
        if (!def) return prev;
        return {
          ...prev,
          documentTypes: {
            ...prev.documentTypes,
            [docType]: {
              ...def,
              fields: def.fields.map((f) =>
                f.key === fieldKey
                  ? { ...f, aliases: f.aliases.filter((a) => a !== alias) }
                  : f
              ),
            },
          },
        };
      });
    },
    []
  );

  const resetToDefaults = useCallback(() => {
    setLibrary(getDefaultDefinitions());
  }, []);

  const resetDocumentType = useCallback((docType: string) => {
    const defaults = getDefaultDefinitions();
    const defaultDef = defaults.documentTypes[docType];
    if (!defaultDef) return;
    setLibrary((prev) => ({
      ...prev,
      documentTypes: {
        ...prev.documentTypes,
        [docType]: defaultDef,
      },
    }));
  }, []);

  // --- Derived accessors ---

  const fieldLabels = useMemo((): Record<string, string> => {
    const labels: Record<string, string> = {};
    for (const def of Object.values(library.documentTypes)) {
      for (const field of def.fields) {
        labels[field.key] = field.label;
      }
    }
    return labels;
  }, [library]);

  const documentFields = useMemo((): Record<string, string[]> => {
    const fields: Record<string, string[]> = {};
    for (const [type, def] of Object.entries(library.documentTypes)) {
      fields[type] = def.fields.map((f) => f.key);
    }
    return fields;
  }, [library]);

  const documentTypeLabels = useMemo((): Record<string, string> => {
    const labels: Record<string, string> = {};
    for (const [type, def] of Object.entries(library.documentTypes)) {
      labels[type] = def.label;
    }
    return labels;
  }, [library]);

  const getPayload = useCallback((): DefinitionLibraryPayload => {
    const payload: DefinitionLibraryPayload = { documentTypes: {} };
    for (const [type, def] of Object.entries(library.documentTypes)) {
      payload.documentTypes[type] = {
        label: def.label,
        fields: def.fields.map((f) => ({
          key: f.key,
          description: f.description,
          aliases: f.aliases,
          ...(f.contextNote ? { contextNote: f.contextNote } : {}),
        })),
      };
    }
    return payload;
  }, [library]);

  return {
    library,
    isLoaded,
    updateFieldLabel,
    updateFieldDescription,
    updateContextNote,
    addField,
    removeField,
    addAlias,
    removeAlias,
    resetToDefaults,
    resetDocumentType,
    fieldLabels,
    documentFields,
    documentTypeLabels,
    getPayload,
  };
}
