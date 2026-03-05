import Anthropic from '@anthropic-ai/sdk';
import type { AIAdapter, AIRequestParams, AIResponse, AIContentBlock } from '../provider-types';
import { ProviderAPIError } from '../provider-types';

// ---------------------------------------------------------------------------
// Anthropic Adapter
// ---------------------------------------------------------------------------

function translateContent(blocks: AIContentBlock[]): Anthropic.Messages.ContentBlockParam[] {
  return blocks.map((block) => {
    switch (block.type) {
      case 'text':
        return { type: 'text' as const, text: block.text };
      case 'document':
        return {
          type: 'document' as const,
          source: {
            type: 'base64' as const,
            media_type: block.mediaType as 'application/pdf',
            data: block.base64,
          },
        };
      case 'image':
        return {
          type: 'image' as const,
          source: {
            type: 'base64' as const,
            media_type: block.mediaType as 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif',
            data: block.base64,
          },
        };
    }
  });
}

function translateMessages(
  messages: AIRequestParams['messages'],
): Anthropic.Messages.MessageParam[] {
  return messages.map((msg) => ({
    role: msg.role,
    content:
      typeof msg.content === 'string'
        ? msg.content
        : translateContent(msg.content),
  }));
}

function extractText(response: Anthropic.Message): string {
  return response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('');
}

function extractToolInput(response: Anthropic.Message): Record<string, unknown> | undefined {
  const toolBlock = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
  );
  return toolBlock ? (toolBlock.input as Record<string, unknown>) : undefined;
}

function wrapError(error: unknown): never {
  if (error instanceof Anthropic.APIConnectionError) {
    throw new ProviderAPIError(
      error.message,
      0,
      'anthropic',
      true,
    );
  }
  if (error instanceof Anthropic.APIError) {
    throw new ProviderAPIError(
      error.message,
      error.status,
      'anthropic',
      false,
      error.headers as unknown as Headers | null,
    );
  }
  throw error;
}

export class AnthropicAdapter implements AIAdapter {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({ maxRetries: 0 });
  }

  private buildParams(
    params: AIRequestParams,
  ): Anthropic.Messages.MessageCreateParamsNonStreaming {
    const base: Anthropic.Messages.MessageCreateParamsNonStreaming = {
      model: params.model,
      max_tokens: params.max_tokens,
      system: params.cache_control_on_system
        ? [{ type: 'text', text: params.system, cache_control: { type: 'ephemeral' } }]
        : params.system,
      messages: translateMessages(params.messages),
    };

    // Anthropic API constraint: thinking must be disabled when tool_choice
    // forces a specific tool. Auto-disable thinking in that case to prevent
    // 400 errors from reaching production.
    const forcesTool = params.tool_choice?.type === 'tool';
    const thinking = forcesTool && params.thinking?.type !== 'disabled'
      ? { type: 'disabled' }
      : params.thinking;

    if (thinking) {
      (base as unknown as Record<string, unknown>).thinking = thinking;
    }
    if (params.output_config) {
      (base as unknown as Record<string, unknown>).output_config = params.output_config;
    }

    // Tool use — forces structured JSON output
    if (params.tools && params.tools.length > 0) {
      (base as unknown as Record<string, unknown>).tools = params.tools.map(t => ({
        name: t.name,
        description: t.description,
        input_schema: t.input_schema,
      }));
      if (params.tool_choice) {
        (base as unknown as Record<string, unknown>).tool_choice = params.tool_choice;
      }
    }

    return base;
  }

  async createMessage(params: AIRequestParams): Promise<AIResponse> {
    try {
      const response = await this.client.messages.create(this.buildParams(params));
      return {
        text: extractText(response),
        stopReason: response.stop_reason ?? 'end_turn',
        inputTokens: response.usage?.input_tokens,
        toolInput: extractToolInput(response),
      };
    } catch (error) {
      wrapError(error);
    }
  }

  async streamMessage(params: AIRequestParams): Promise<AIResponse> {
    try {
      const streamParams = this.buildParams(params) as Anthropic.Messages.MessageStreamParams;
      const response = await this.client.messages.stream(streamParams).finalMessage();
      return {
        text: extractText(response),
        stopReason: response.stop_reason ?? 'end_turn',
        inputTokens: response.usage?.input_tokens,
        toolInput: extractToolInput(response),
      };
    } catch (error) {
      wrapError(error);
    }
  }
}
