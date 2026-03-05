// ---------------------------------------------------------------------------
// Provider-agnostic AI types
// ---------------------------------------------------------------------------

export type AIProvider = 'anthropic' | 'openai';

export interface ProviderConfig {
  provider: AIProvider;
  model: string;
}

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  anthropic: 'claude-sonnet-4-6',
  openai: 'gpt-5.2',
};

// ---------------------------------------------------------------------------
// Provider-agnostic request / response types
// ---------------------------------------------------------------------------

export interface AITool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface AIToolChoice {
  type: 'auto' | 'any' | 'tool';
  name?: string;
}

export interface AIRequestParams {
  model: string;
  max_tokens: number;
  system: string;
  messages: AIMessage[];
  // Anthropic-specific (silently ignored or mapped for OpenAI)
  thinking?: { type: string; budget_tokens?: number };
  output_config?: { effort: string };
  cache_control_on_system?: boolean;
  // Tool use — forces structured JSON output matching the schema
  tools?: AITool[];
  tool_choice?: AIToolChoice;
}

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string | AIContentBlock[];
}

export type AIContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; base64: string; mediaType: string }
  | { type: 'document'; base64: string; mediaType: string };

export interface AIResponse {
  text: string;
  stopReason: string;
  inputTokens?: number;
  /** Parsed JSON from a tool_use content block (when tools are used) */
  toolInput?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Provider-agnostic error class
// ---------------------------------------------------------------------------

export class ProviderAPIError extends Error {
  constructor(
    message: string,
    public status: number,
    public provider: AIProvider,
    public isConnectionError: boolean = false,
    public headers?: Headers | null,
  ) {
    super(message);
    this.name = 'ProviderAPIError';
  }
}

// ---------------------------------------------------------------------------
// Adapter interface
// ---------------------------------------------------------------------------

export interface AIAdapter {
  createMessage(params: AIRequestParams): Promise<AIResponse>;
  streamMessage(params: AIRequestParams): Promise<AIResponse>;
}
