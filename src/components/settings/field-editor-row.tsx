'use client';

import { useState } from 'react';
import { FieldDefinition } from '@/lib/types/definitions';

interface FieldEditorRowProps {
  field: FieldDefinition;
  docType: string;
  onUpdateLabel: (docType: string, fieldKey: string, label: string) => void;
  onUpdateDescription: (docType: string, fieldKey: string, desc: string) => void;
  onUpdateContextNote: (docType: string, fieldKey: string, note: string) => void;
  onAddAlias: (docType: string, fieldKey: string, alias: string) => void;
  onRemoveAlias: (docType: string, fieldKey: string, alias: string) => void;
  onRemoveField: (docType: string, fieldKey: string) => void;
}

export default function FieldEditorRow({
  field,
  docType,
  onUpdateLabel,
  onUpdateDescription,
  onUpdateContextNote,
  onAddAlias,
  onRemoveAlias,
  onRemoveField,
}: FieldEditorRowProps) {
  const [aliasInput, setAliasInput] = useState('');
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  function handleAddAlias() {
    const alias = aliasInput.trim();
    if (!alias) return;
    onAddAlias(docType, field.key, alias);
    setAliasInput('');
  }

  function handleAliasKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddAlias();
    }
  }

  return (
    <div className="border border-gray-200 rounded-lg p-3 space-y-2.5 bg-white">
      {/* Header row: field key + remove button */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
          {field.key}
          {field.isCustom && (
            <span className="ml-1.5 text-brand font-sans font-medium">custom</span>
          )}
        </span>
        {showConfirmDelete ? (
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-red-500">Remove?</span>
            <button
              onClick={() => {
                onRemoveField(docType, field.key);
                setShowConfirmDelete(false);
              }}
              className="text-[10px] font-medium text-red-600 hover:text-red-800 px-1.5 py-0.5 rounded hover:bg-red-50 transition-colors"
            >
              Yes
            </button>
            <button
              onClick={() => setShowConfirmDelete(false)}
              className="text-[10px] font-medium text-gray-500 hover:text-gray-700 px-1.5 py-0.5 rounded hover:bg-gray-100 transition-colors"
            >
              No
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowConfirmDelete(true)}
            className="p-1 rounded text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors"
            title="Remove field"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>

      {/* Label */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Label
        </label>
        <input
          type="text"
          value={field.label}
          onChange={(e) => onUpdateLabel(docType, field.key, e.target.value)}
          className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-brand-gray"
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Description (sent to AI)
        </label>
        <input
          type="text"
          value={field.description}
          onChange={(e) => onUpdateDescription(docType, field.key, e.target.value)}
          className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-gray-600"
        />
      </div>

      {/* Context Note */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Context Note <span className="normal-case font-normal text-gray-300">(per-type AI guidance)</span>
        </label>
        <input
          type="text"
          value={field.contextNote || ''}
          onChange={(e) => onUpdateContextNote(docType, field.key, e.target.value)}
          placeholder="e.g., On this form type, this field means..."
          className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-gray-500 italic placeholder:not-italic placeholder:text-gray-300"
        />
      </div>

      {/* Aliases */}
      <div>
        <label className="block text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1">
          Aliases
        </label>
        <div className="flex flex-wrap gap-1.5 mb-1.5">
          {field.aliases.map((alias) => (
            <span
              key={alias}
              className="inline-flex items-center gap-1 bg-brand-light text-brand-gray text-xs px-2 py-0.5 rounded-full"
            >
              {alias}
              <button
                onClick={() => onRemoveAlias(docType, field.key, alias)}
                className="text-gray-400 hover:text-red-500 transition-colors"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={aliasInput}
            onChange={(e) => setAliasInput(e.target.value)}
            onKeyDown={handleAliasKeyDown}
            placeholder="Add alias..."
            className="flex-1 px-2.5 py-1 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-brand-gray placeholder:text-gray-300"
          />
          <button
            onClick={handleAddAlias}
            disabled={!aliasInput.trim()}
            className="px-2.5 py-1 text-xs font-medium text-brand bg-brand/10 rounded-md hover:bg-brand/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
