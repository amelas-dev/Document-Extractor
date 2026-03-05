'use client';

import { useEffect } from 'react';

export interface ShortcutDef {
  handler: () => void;
  enabled?: boolean;
}

export type ShortcutMap = Record<string, ShortcutDef>;

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

function normalizeKey(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('mod');
  if (e.shiftKey) parts.push('shift');
  if (e.altKey) parts.push('alt');

  let key = e.key.toLowerCase();
  if (key === 'arrowup') key = 'up';
  else if (key === 'arrowdown') key = 'down';
  else if (key === 'arrowleft') key = 'left';
  else if (key === 'arrowright') key = 'right';

  parts.push(key);
  return parts.join('+');
}

export function useKeyboardShortcuts(shortcuts: ShortcutMap, enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTextInput =
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
        target.isContentEditable;

      // Always allow Escape
      if (e.key === 'Escape') {
        const def = shortcuts['escape'];
        if (def && def.enabled !== false) {
          e.preventDefault();
          def.handler();
        }
        return;
      }

      // Suppress all other shortcuts in text inputs
      if (isTextInput) return;

      const normalized = normalizeKey(e);

      // Check normalized key (handles mod+e, mod+shift+e, etc.)
      const def = shortcuts[normalized];
      if (def && def.enabled !== false) {
        e.preventDefault();
        def.handler();
        return;
      }

      // Also check plain key for single-key shortcuts (j, k, e, r, ?)
      const plainKey = e.key.toLowerCase();
      const plainDef = shortcuts[plainKey];
      if (plainDef && plainDef.enabled !== false) {
        // Don't trigger single-key shortcuts if modifier is held
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        plainDef.handler();
      }
    };

    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [shortcuts, enabled]);
}
