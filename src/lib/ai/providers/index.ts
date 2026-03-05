import type { AIAdapter, ProviderConfig } from '../provider-types';
import { AnthropicAdapter } from './anthropic-adapter';
import { OpenAIAdapter } from './openai-adapter';

// ---------------------------------------------------------------------------
// Provider Factory — lazy singleton per provider
// ---------------------------------------------------------------------------

let anthropicAdapter: AIAdapter | null = null;
let openaiAdapter: AIAdapter | null = null;

export function getAdapter(config: ProviderConfig): AIAdapter {
  switch (config.provider) {
    case 'anthropic':
      if (!anthropicAdapter) anthropicAdapter = new AnthropicAdapter();
      return anthropicAdapter;
    case 'openai':
      if (!openaiAdapter) openaiAdapter = new OpenAIAdapter();
      return openaiAdapter;
    default:
      throw new Error(`Unknown AI provider: ${config.provider}`);
  }
}
