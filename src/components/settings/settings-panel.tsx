'use client';

import { useEffect, useMemo, useState } from 'react';
import { DefinitionLibrary, FieldDefinition } from '@/lib/types/definitions';
import { DEFAULT_MODELS } from '@/lib/ai/provider-types';
import type { AIProvider } from '@/lib/ai/provider-types';
import DocumentTypeEditor from './document-type-editor';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  library: DefinitionLibrary;
  investorGroupingEnabled: boolean;
  onToggleInvestorGrouping: (enabled: boolean) => void;
  aiProvider: AIProvider;
  aiModel: string;
  onChangeProvider: (provider: AIProvider) => void;
  onChangeModel: (model: string) => void;
  onUpdateFieldLabel: (docType: string, fieldKey: string, label: string) => void;
  onUpdateFieldDescription: (docType: string, fieldKey: string, desc: string) => void;
  onUpdateContextNote: (docType: string, fieldKey: string, note: string) => void;
  onAddField: (docType: string, field: FieldDefinition) => void;
  onRemoveField: (docType: string, fieldKey: string) => void;
  onAddAlias: (docType: string, fieldKey: string, alias: string) => void;
  onRemoveAlias: (docType: string, fieldKey: string, alias: string) => void;
  onResetToDefaults: () => void;
  onResetDocumentType: (docType: string) => void;
}

type Section = 'general' | string; // 'general' or a document type key

interface SearchResult {
  type: 'general-setting' | 'field';
  label: string;
  description: string;
  section: Section;
  docTypeLabel?: string;
}

export default function SettingsPanel({
  isOpen,
  onClose,
  library,
  investorGroupingEnabled,
  onToggleInvestorGrouping,
  aiProvider,
  aiModel,
  onChangeProvider,
  onChangeModel,
  onUpdateFieldLabel,
  onUpdateFieldDescription,
  onUpdateContextNote,
  onAddField,
  onRemoveField,
  onAddAlias,
  onRemoveAlias,
  onResetToDefaults,
  onResetDocumentType,
}: SettingsPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeSection, setActiveSection] = useState<Section>('general');
  const [globalSearch, setGlobalSearch] = useState('');

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') { setConfirmReset(false); onClose(); }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset state when panel closes
  useEffect(() => {
    if (!isOpen) {
      setConfirmReset(false);
      setGlobalSearch('');
    }
  }, [isOpen]);

  // Prevent body scroll when panel is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const docTypes = Object.values(library.documentTypes);
  const activeDocType = activeSection !== 'general'
    ? library.documentTypes[activeSection]
    : null;

  // Global search results
  const globalSearchQuery = globalSearch.toLowerCase().trim();
  const searchResults = useMemo<SearchResult[]>(() => {
    if (!globalSearchQuery) return [];
    const results: SearchResult[] = [];

    // Search general settings
    const generalItems = [
      { label: 'AI Provider', description: 'Anthropic or OpenAI backend' },
      { label: 'Model', description: 'AI model for extraction' },
      { label: 'Investor Grouping', description: 'Group documents by investor for batch export' },
    ];
    for (const item of generalItems) {
      if (
        item.label.toLowerCase().includes(globalSearchQuery) ||
        item.description.toLowerCase().includes(globalSearchQuery)
      ) {
        results.push({ type: 'general-setting', label: item.label, description: item.description, section: 'general' });
      }
    }

    // Search all document type fields
    for (const def of docTypes) {
      for (const field of def.fields) {
        if (
          field.key.toLowerCase().includes(globalSearchQuery) ||
          field.label.toLowerCase().includes(globalSearchQuery) ||
          field.description.toLowerCase().includes(globalSearchQuery) ||
          (field.contextNote && field.contextNote.toLowerCase().includes(globalSearchQuery)) ||
          field.aliases.some((a) => a.toLowerCase().includes(globalSearchQuery))
        ) {
          results.push({
            type: 'field',
            label: field.label,
            description: field.description,
            section: def.type,
            docTypeLabel: def.label,
          });
        }
      }
    }

    return results;
  }, [globalSearchQuery, docTypes]);

  function handleSearchResultClick(result: SearchResult) {
    setActiveSection(result.section);
    setGlobalSearch('');
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/30 z-[60] transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
      />

      {/* Modal centering container */}
      <div
        className={`fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 transition-opacity duration-300 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Modal box — fixed size, sidebar layout */}
        <div
          className={`w-full max-w-4xl bg-white shadow-2xl flex flex-col transform transition-all duration-300 ease-out max-sm:fixed max-sm:inset-0 max-sm:rounded-none sm:h-[85vh] sm:rounded-xl ${
            isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between shrink-0 bg-white sm:rounded-t-xl">
            <div className="flex items-center gap-4 flex-1 min-w-0">
              <div className="shrink-0">
                <h2 className="text-sm font-semibold text-brand-gray">Settings</h2>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  Configure extraction and customize field definitions
                </p>
              </div>

              {/* Global search */}
              <div className="relative flex-1 max-w-xs">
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
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search all settings..."
                  className="w-full pl-8 pr-8 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 text-brand-gray placeholder:text-gray-300 bg-white"
                />
                {globalSearch && (
                  <button
                    onClick={() => setGlobalSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}

                {/* Search results dropdown */}
                {globalSearchQuery && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 max-h-64 overflow-y-auto">
                    {searchResults.length === 0 ? (
                      <div className="px-3 py-3 text-xs text-gray-400">
                        No results for &ldquo;{globalSearch}&rdquo;
                      </div>
                    ) : (
                      <>
                        <div className="px-3 py-1.5 text-[10px] text-gray-400 border-b border-gray-100">
                          {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
                        </div>
                        {searchResults.slice(0, 20).map((result, i) => (
                          <button
                            key={`${result.section}-${result.label}-${i}`}
                            onClick={() => handleSearchResultClick(result)}
                            className="w-full text-left px-3 py-2 hover:bg-brand-light/50 transition-colors flex items-center gap-2 border-b border-gray-50 last:border-0"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-brand-gray truncate">{result.label}</p>
                              <p className="text-[10px] text-gray-400 truncate">{result.description}</p>
                            </div>
                            <span className="text-[9px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded shrink-0">
                              {result.type === 'general-setting' ? 'General' : result.docTypeLabel}
                            </span>
                          </button>
                        ))}
                        {searchResults.length > 20 && (
                          <div className="px-3 py-1.5 text-[10px] text-gray-400 border-t border-gray-100">
                            +{searchResults.length - 20} more results
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-3">
              {confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-red-500 font-medium">Reset everything?</span>
                  <button
                    onClick={() => { onResetToDefaults(); setConfirmReset(false); }}
                    className="text-[10px] font-medium text-white bg-red-500 px-2 py-1 rounded hover:bg-red-600 transition-colors"
                  >
                    Reset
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
                  Reset All
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-brand-light text-gray-400 hover:text-brand-gray transition-colors"
                aria-label="Close settings"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Body: sidebar + content */}
          <div className="flex flex-1 min-h-0">
            {/* Left sidebar nav */}
            <nav className="w-48 shrink-0 border-r border-gray-200 bg-gray-50/80 py-3 overflow-y-auto sm:rounded-bl-xl">
              {/* General */}
              <div className="px-3 mb-1">
                <button
                  onClick={() => setActiveSection('general')}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
                    activeSection === 'general'
                      ? 'bg-white text-brand-gray shadow-sm'
                      : 'text-gray-500 hover:bg-white/60 hover:text-brand-gray'
                  }`}
                >
                  <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  General
                </button>
              </div>

              {/* Document Types heading */}
              <div className="px-5 pt-3 pb-1.5">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                  Document Types
                </span>
              </div>

              {/* Document type nav items */}
              <div className="px-3 space-y-0.5">
                {docTypes.map((def) => {
                  const customCount = def.fields.filter((f) => f.isCustom).length;
                  return (
                    <button
                      key={def.type}
                      onClick={() => setActiveSection(def.type)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                        activeSection === def.type
                          ? 'bg-white text-brand-gray font-medium shadow-sm'
                          : 'text-gray-500 hover:bg-white/60 hover:text-brand-gray'
                      }`}
                    >
                      <span className="truncate">{def.label}</span>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <span className="text-[9px] text-gray-400 tabular-nums">
                          {def.fields.length}
                        </span>
                        {customCount > 0 && (
                          <span className="text-[9px] text-brand bg-brand/10 px-1 rounded">
                            +{customCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Right content area */}
            <div className="flex-1 overflow-y-auto">
              {activeSection === 'general' ? (
                <GeneralSection
                  aiProvider={aiProvider}
                  aiModel={aiModel}
                  onChangeProvider={onChangeProvider}
                  onChangeModel={onChangeModel}
                  investorGroupingEnabled={investorGroupingEnabled}
                  onToggleInvestorGrouping={onToggleInvestorGrouping}
                />
              ) : activeDocType ? (
                <DocumentTypeEditor
                  key={activeDocType.type}
                  definition={activeDocType}
                  allDocumentTypes={library.documentTypes}
                  onUpdateFieldLabel={onUpdateFieldLabel}
                  onUpdateFieldDescription={onUpdateFieldDescription}
                  onUpdateContextNote={onUpdateContextNote}
                  onAddField={onAddField}
                  onRemoveField={onRemoveField}
                  onAddAlias={onAddAlias}
                  onRemoveAlias={onRemoveAlias}
                  onResetDocumentType={onResetDocumentType}
                />
              ) : null}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3 border-t border-gray-200 shrink-0 bg-white sm:rounded-b-xl">
            <p className="text-[10px] text-gray-400">
              Changes are saved automatically and persist across sessions.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}


/* ---------- General Settings Section ---------- */

function GeneralSection({
  aiProvider,
  aiModel,
  onChangeProvider,
  onChangeModel,
  investorGroupingEnabled,
  onToggleInvestorGrouping,
}: {
  aiProvider: AIProvider;
  aiModel: string;
  onChangeProvider: (provider: AIProvider) => void;
  onChangeModel: (model: string) => void;
  investorGroupingEnabled: boolean;
  onToggleInvestorGrouping: (enabled: boolean) => void;
}) {
  return (
    <div className="p-6 space-y-6">
      {/* Section header */}
      <div>
        <h3 className="text-sm font-semibold text-brand-gray">General</h3>
        <p className="text-[11px] text-gray-400 mt-0.5">
          AI provider configuration and feature toggles
        </p>
      </div>

      {/* AI Provider */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
          <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <span className="text-xs font-medium text-brand-gray">AI Provider</span>
        </div>

        {/* Provider toggle */}
        <div>
          <label className="block text-[11px] font-medium text-gray-500 mb-1.5">
            Provider
          </label>
          <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5 max-w-xs">
            <button
              onClick={() => onChangeProvider('anthropic')}
              className={`flex-1 text-xs font-medium py-1.5 rounded-md transition-colors ${
                aiProvider === 'anthropic'
                  ? 'bg-white text-brand-gray shadow-sm'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              Anthropic
            </button>
            <button
              onClick={() => onChangeProvider('openai')}
              className={`flex-1 text-xs font-medium py-1.5 rounded-md transition-colors ${
                aiProvider === 'openai'
                  ? 'bg-white text-brand-gray shadow-sm'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              OpenAI
            </button>
          </div>
        </div>

        {/* Model input */}
        <div>
          <label className="block text-[11px] font-medium text-gray-500 mb-1.5">
            Model
          </label>
          <input
            type="text"
            value={aiModel}
            onChange={(e) => onChangeModel(e.target.value)}
            placeholder={DEFAULT_MODELS[aiProvider]}
            className="w-full max-w-sm text-xs px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand/50 focus:border-brand/50 placeholder:text-gray-300"
          />
          <p className="text-[10px] text-gray-400 mt-1.5">
            Leave blank for default. Requires{' '}
            <code className="text-[10px] bg-gray-100 px-1 py-0.5 rounded font-mono">
              {aiProvider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY'}
            </code>{' '}
            in .env.local
          </p>
        </div>
      </div>

      {/* Features */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
          <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
          </svg>
          <span className="text-xs font-medium text-brand-gray">Features</span>
        </div>

        {/* Investor grouping */}
        <div className="flex items-center justify-between max-w-sm">
          <div>
            <p className="text-[11px] font-medium text-gray-600">Investor Grouping</p>
            <p className="text-[10px] text-gray-400 mt-0.5">
              Group documents by investor for batch export
            </p>
          </div>
          <button
            role="switch"
            aria-checked={investorGroupingEnabled}
            aria-label="Toggle investor grouping"
            onClick={() => onToggleInvestorGrouping(!investorGroupingEnabled)}
            className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 focus-visible:outline-none ${
              investorGroupingEnabled ? 'bg-brand' : 'bg-gray-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform shadow-sm ${
                investorGroupingEnabled ? 'translate-x-[18px]' : 'translate-x-[3px]'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
