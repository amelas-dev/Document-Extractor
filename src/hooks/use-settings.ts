'use client';

import { useState, useEffect, useCallback } from 'react';
import type { AIProvider } from '@/lib/ai/provider-types';

export interface AppSettings {
  investorGroupingEnabled: boolean;
  sidebarCollapsed: boolean;
  aiProvider: AIProvider;
  aiModel: string; // empty = use default for provider
}

const STORAGE_KEY = 'gpfs-settings';
const DEFAULTS: AppSettings = {
  investorGroupingEnabled: false,
  sidebarCollapsed: false,
  aiProvider: 'anthropic',
  aiModel: '',
};

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<AppSettings>;
        setSettings({ ...DEFAULTS, ...parsed });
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings, isLoaded]);

  const setInvestorGrouping = useCallback((enabled: boolean) => {
    setSettings((prev) => ({ ...prev, investorGroupingEnabled: enabled }));
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSettings((prev) => ({ ...prev, sidebarCollapsed: collapsed }));
  }, []);

  const setAIProvider = useCallback((provider: AIProvider) => {
    setSettings((prev) => ({ ...prev, aiProvider: provider, aiModel: '' }));
  }, []);

  const setAIModel = useCallback((model: string) => {
    setSettings((prev) => ({ ...prev, aiModel: model }));
  }, []);

  return {
    settings,
    isLoaded,
    setInvestorGrouping,
    setSidebarCollapsed,
    setAIProvider,
    setAIModel,
  };
}
