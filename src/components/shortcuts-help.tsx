'use client';

import { useEffect } from 'react';

interface ShortcutsHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const mod = isMac ? '\u2318' : 'Ctrl';

const SHORTCUT_GROUPS = [
  {
    label: 'Navigation',
    shortcuts: [
      { keys: ['J', '\u2193'], description: 'Next document' },
      { keys: ['K', '\u2191'], description: 'Previous document' },
    ],
  },
  {
    label: 'Editing',
    shortcuts: [
      { keys: ['E'], description: 'Edit first field' },
      { keys: ['Esc'], description: 'Cancel edit / close' },
    ],
  },
  {
    label: 'Actions',
    shortcuts: [
      { keys: [`${mod}+E`], description: 'Export current CSV' },
      { keys: [`${mod}+Shift+E`], description: 'Export all CSV' },
      { keys: ['R'], description: 'Retry failed extraction' },
      { keys: ['Del'], description: 'Remove document' },
    ],
  },
  {
    label: 'Help',
    shortcuts: [
      { keys: ['?'], description: 'Toggle this panel' },
    ],
  },
];

export default function ShortcutsHelp({ isOpen, onClose }: ShortcutsHelpProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative bg-white rounded-xl shadow-2xl border border-gray-200 p-6 max-w-md w-full mx-4 animate-[step-enter_0.2s_ease-out]">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-semibold text-brand-gray">Keyboard Shortcuts</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-brand-light text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.label}>
              <h3 className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
                {group.label}
              </h3>
              <div className="space-y-1.5">
                {group.shortcuts.map((s) => (
                  <div key={s.description} className="flex items-center justify-between gap-4">
                    <span className="text-xs text-brand-gray">{s.description}</span>
                    <div className="flex items-center gap-1">
                      {s.keys.map((k, i) => (
                        <span key={k}>
                          {i > 0 && <span className="text-[10px] text-gray-300 mx-0.5">/</span>}
                          <kbd className="inline-flex items-center justify-center min-w-[22px] px-1.5 py-0.5 bg-brand-light border border-gray-200 rounded text-[10px] font-mono text-brand-gray">
                            {k}
                          </kbd>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
