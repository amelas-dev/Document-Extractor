'use client';

import { useState } from 'react';
import { FieldDefinition, DocumentTypeDefinition } from '@/lib/types/definitions';

interface AddFieldFormProps {
  docType: string;
  existingKeys: string[];
  allDocumentTypes: Record<string, DocumentTypeDefinition>;
  onAddField: (docType: string, field: FieldDefinition) => void;
  onCancel: () => void;
}

function toCamelCase(str: string): string {
  return str
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .map((word, i) =>
      i === 0
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    )
    .join('');
}

export default function AddFieldForm({
  docType,
  existingKeys,
  allDocumentTypes,
  onAddField,
  onCancel,
}: AddFieldFormProps) {
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [contextNote, setContextNote] = useState('');
  const [keyOverride, setKeyOverride] = useState('');
  const [importedFrom, setImportedFrom] = useState('');

  // Build list of importable fields from other document types
  const importableFields: { typeKey: string; typeLabel: string; field: FieldDefinition }[] = [];
  for (const [typeKey, typeDef] of Object.entries(allDocumentTypes)) {
    if (typeKey === docType) continue;
    for (const field of typeDef.fields) {
      // Only show fields not already in this document type
      if (!existingKeys.includes(field.key)) {
        importableFields.push({ typeKey, typeLabel: typeDef.label, field });
      }
    }
  }

  // Group by document type for the optgroup display
  const groupedImportable = importableFields.reduce<
    Record<string, { typeLabel: string; fields: FieldDefinition[] }>
  >((acc, item) => {
    if (!acc[item.typeKey]) {
      acc[item.typeKey] = { typeLabel: item.typeLabel, fields: [] };
    }
    // Avoid duplicate keys across types in the same group
    if (!acc[item.typeKey].fields.some((f) => f.key === item.field.key)) {
      acc[item.typeKey].fields.push(item.field);
    }
    return acc;
  }, {});

  function handleImportSelect(value: string) {
    setImportedFrom(value);
    if (!value) return;
    // Find the field across all types
    const found = importableFields.find((f) => f.field.key === value);
    if (found) {
      setLabel(found.field.label);
      setKeyOverride(found.field.key);
      setDescription(found.field.description);
      setContextNote('');
    }
  }

  const autoKey = toCamelCase(label);
  const finalKey = keyOverride.trim() || autoKey;
  const isDuplicate = existingKeys.includes(finalKey);
  const isValid = finalKey && label.trim() && !isDuplicate;
  const isImported = !!importedFrom;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid) return;
    onAddField(docType, {
      key: finalKey,
      label: label.trim(),
      description: description.trim(),
      aliases: [],
      contextNote: contextNote.trim() || undefined,
      isCustom: true,
    });
    setLabel('');
    setDescription('');
    setContextNote('');
    setKeyOverride('');
    setImportedFrom('');
    onCancel();
  }

  return (
    <form onSubmit={handleSubmit} className="border border-dashed border-brand/40 rounded-lg p-3 space-y-2.5 bg-brand-light/50">
      <div className="text-xs font-medium text-brand-gray">New Field</div>

      {/* Import existing field selector */}
      {importableFields.length > 0 && (
        <div>
          <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
            Import from another type <span className="normal-case font-normal text-gray-300">(optional)</span>
          </label>
          <select
            value={importedFrom}
            onChange={(e) => handleImportSelect(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-brand-gray bg-white"
          >
            <option value="">Create new field...</option>
            {Object.entries(groupedImportable).map(([typeKey, group]) => (
              <optgroup key={typeKey} label={group.typeLabel}>
                {group.fields.map((field) => (
                  <option key={`${typeKey}-${field.key}`} value={field.key}>
                    {field.label} ({field.key})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      {/* Label */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Label *
        </label>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g., Fund Manager"
          autoFocus={!importableFields.length}
          className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-brand-gray bg-white"
        />
      </div>

      {/* Key (auto-generated from label, overridable) */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Field Key
          {isImported ? (
            <span className="text-brand font-normal ml-1">(imported — locked)</span>
          ) : (
            <span className="text-gray-300 font-normal ml-1">(auto-generated, editable)</span>
          )}
        </label>
        <input
          type="text"
          value={keyOverride || autoKey}
          onChange={(e) => !isImported && setKeyOverride(e.target.value)}
          placeholder="camelCaseKey"
          readOnly={isImported}
          className={`w-full px-2.5 py-1.5 text-sm font-mono border rounded-md focus:outline-none focus:ring-1 bg-white ${
            isDuplicate
              ? 'border-red-300 focus:ring-red-300 focus:border-red-300 text-red-600'
              : isImported
                ? 'border-brand/30 bg-brand-light/50 text-brand-gray/70 cursor-not-allowed'
                : 'border-gray-200 focus:ring-brand/50 focus:border-brand/50 text-brand-gray'
          }`}
        />
        {isDuplicate && (
          <p className="text-[10px] text-red-500 mt-0.5">This key already exists</p>
        )}
      </div>

      {/* Description */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Description (sent to AI)
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g., Name of the fund manager"
          className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-gray-600 bg-white"
        />
      </div>

      {/* Context Note */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Context Note <span className="normal-case font-normal text-gray-300">(per-type AI guidance)</span>
        </label>
        <input
          type="text"
          value={contextNote}
          onChange={(e) => setContextNote(e.target.value)}
          placeholder="e.g., On this form type, this field means..."
          className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-gray-500 italic placeholder:not-italic placeholder:text-gray-300 bg-white"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={!isValid}
          className="px-3 py-1.5 text-xs font-medium text-white bg-brand rounded-md hover:bg-brand/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isImported ? 'Import Field' : 'Add Field'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
