'use client';

import { useState } from 'react';
import { DocumentTypeDefinition, FieldDefinition } from '@/lib/types/definitions';
import FieldEditorRow from './field-editor-row';
import AddFieldForm from './add-field-form';

interface DocumentTypeEditorProps {
  definition: DocumentTypeDefinition;
  allDocumentTypes: Record<string, DocumentTypeDefinition>;
  onUpdateFieldLabel: (docType: string, fieldKey: string, label: string) => void;
  onUpdateFieldDescription: (docType: string, fieldKey: string, desc: string) => void;
  onUpdateContextNote: (docType: string, fieldKey: string, note: string) => void;
  onAddField: (docType: string, field: FieldDefinition) => void;
  onRemoveField: (docType: string, fieldKey: string) => void;
  onAddAlias: (docType: string, fieldKey: string, alias: string) => void;
  onRemoveAlias: (docType: string, fieldKey: string, alias: string) => void;
  onResetDocumentType: (docType: string) => void;
}

export default function DocumentTypeEditor({
  definition,
  allDocumentTypes,
  onUpdateFieldLabel,
  onUpdateFieldDescription,
  onUpdateContextNote,
  onAddField,
  onRemoveField,
  onAddAlias,
  onRemoveAlias,
  onResetDocumentType,
}: DocumentTypeEditorProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const fieldCount = definition.fields.length;
  const customCount = definition.fields.filter((f) => f.isCustom).length;

  const normalizedQuery = searchQuery.toLowerCase().trim();
  const filteredFields = normalizedQuery
    ? definition.fields.filter((field) =>
        field.key.toLowerCase().includes(normalizedQuery) ||
        field.label.toLowerCase().includes(normalizedQuery) ||
        field.description.toLowerCase().includes(normalizedQuery) ||
        (field.contextNote && field.contextNote.toLowerCase().includes(normalizedQuery)) ||
        field.aliases.some((alias) => alias.toLowerCase().includes(normalizedQuery))
      )
    : definition.fields;

  return (
    <div>
      {/* Sticky header: title + search */}
      <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-6 pt-5 pb-4 space-y-3">
        {/* Title row */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-brand-gray">{definition.label}</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {fieldCount} field{fieldCount !== 1 ? 's' : ''}
              {customCount > 0 && (
                <span className="text-brand ml-1">
                  ({customCount} custom)
                </span>
              )}
            </p>
          </div>
          <div>
            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-red-500 font-medium">Reset?</span>
                <button
                  onClick={() => { onResetDocumentType(definition.type); setConfirmReset(false); }}
                  className="text-[10px] font-medium text-white bg-red-500 px-2 py-1 rounded hover:bg-red-600 transition-colors"
                >
                  Yes
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="text-[10px] font-medium text-gray-400 px-2 py-1 rounded hover:bg-gray-100 transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className="text-[10px] font-medium text-gray-400 hover:text-red-500 px-2 py-1 rounded hover:bg-red-50 transition-colors"
              >
                Reset to defaults
              </button>
            )}
          </div>
        </div>

        {/* Search/filter */}
        <div className="relative">
          <svg
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Filter ${fieldCount} fields...`}
            className="w-full pl-8 pr-8 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-brand-gray placeholder:text-gray-300 bg-white"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Match count when searching */}
        {normalizedQuery && (
          <p className="text-[10px] text-gray-400">
            {filteredFields.length === 0
              ? 'No fields match your search'
              : `${filteredFields.length} of ${fieldCount} fields`}
          </p>
        )}
      </div>

      {/* Fields list */}
      <div className="px-6 py-4 space-y-2.5">
        {filteredFields.map((field) => (
          <FieldEditorRow
            key={field.key}
            field={field}
            docType={definition.type}
            onUpdateLabel={onUpdateFieldLabel}
            onUpdateDescription={onUpdateFieldDescription}
            onUpdateContextNote={onUpdateContextNote}
            onAddAlias={onAddAlias}
            onRemoveAlias={onRemoveAlias}
            onRemoveField={onRemoveField}
          />
        ))}

        {/* Add field — hidden during search */}
        {!normalizedQuery && (
          <>
            {showAddForm ? (
              <AddFieldForm
                docType={definition.type}
                existingKeys={definition.fields.map((f) => f.key)}
                allDocumentTypes={allDocumentTypes}
                onAddField={onAddField}
                onCancel={() => setShowAddForm(false)}
              />
            ) : (
              <button
                onClick={() => setShowAddForm(true)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-brand border border-dashed border-brand/30 rounded-lg hover:bg-brand/5 transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Field
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
