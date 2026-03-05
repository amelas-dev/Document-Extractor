import OpenAI from 'openai';
import type { AIAdapter, AIRequestParams, AIResponse, AIContentBlock, AIMessage } from '../provider-types';
import { ProviderAPIError } from '../provider-types';

// ---------------------------------------------------------------------------
// OpenAI Adapter
// ---------------------------------------------------------------------------

/** Map a single AIContentBlock to an OpenAI chat content part. */
function translateBlock(block: AIContentBlock): OpenAI.Chat.Completions.ChatCompletionContentPart {
  switch (block.type) {
    case 'text':
      return { type: 'text', text: block.text };
    case 'image':
      return {
        type: 'image_url',
        image_url: {
          url: `data:${block.mediaType};base64,${block.base64}`,
          detail: 'auto',
        },
      };
    case 'document':
      // OpenAI PDF file input format
      return {
        type: 'file',
        file: {
          filename: 'document.pdf',
          file_data: `data:${block.mediaType};base64,${block.base64}`,
        },
      } as unknown as OpenAI.Chat.Completions.ChatCompletionContentPart;
  }
}

function translateMessages(
  systemPrompt: string,
  messages: AIMessage[],
): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  const result: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
  ];

  for (const msg of messages) {
    if (typeof msg.content === 'string') {
      result.push({ role: msg.role, content: msg.content });
    } else {
      result.push({
        role: msg.role,
        content: msg.content.map(translateBlock),
      } as OpenAI.Chat.Completions.ChatCompletionMessageParam);
    }
  }

  return result;
}

/** Map Anthropic thinking config to OpenAI reasoning_effort. */
function mapReasoningEffort(
  thinking?: { type: string; budget_tokens?: number },
): 'low' | 'medium' | 'high' | undefined {
  if (!thinking) return undefined;
  switch (thinking.type) {
    case 'disabled':
      return undefined; // No reasoning
    case 'adaptive':
      return 'medium';
    case 'enabled':
      return thinking.budget_tokens && thinking.budget_tokens >= 8192 ? 'high' : 'medium';
    default:
      return undefined;
  }
}

/** Map OpenAI finish_reason to our normalized stopReason. */
function mapStopReason(finishReason: string | null): string {
  switch (finishReason) {
    case 'stop':
      return 'end_turn';
    case 'length':
      return 'max_tokens';
    case 'content_filter':
      return 'refusal';
    case 'tool_calls':
      return 'tool_use';
    default:
      return finishReason || 'end_turn';
  }
}

function wrapError(error: unknown): never {
  if (error instanceof OpenAI.APIConnectionError) {
    throw new ProviderAPIError(
      error.message,
      0,
      'openai',
      true,
    );
  }
  if (error instanceof OpenAI.APIError) {
    throw new ProviderAPIError(
      error.message,
      error.status ?? 0,
      'openai',
      false,
    );
  }
  throw error;
}

export class OpenAIAdapter implements AIAdapter {
  private client: OpenAI;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new ProviderAPIError(
        'OPENAI_API_KEY environment variable is required when using OpenAI provider. ' +
        'Add it to your .env.local file.',
        401,
        'openai',
      );
    }
    this.client = new OpenAI({ apiKey, maxRetries: 0 });
  }

  private buildParams(
    params: AIRequestParams,
  ): OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming {
    const base: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming = {
      model: params.model,
      max_completion_tokens: params.max_tokens,
      messages: translateMessages(params.system, params.messages),
      response_format: { type: 'json_object' },
    };

    const reasoning = mapReasoningEffort(params.thinking);
    if (reasoning) {
      (base as unknown as Record<string, unknown>).reasoning_effort = reasoning;
    }

    return base;
  }

  async createMessage(params: AIRequestParams): Promise<AIResponse> {
    try {
      const response = await this.client.chat.completions.create(this.buildParams(params));
      const choice = response.choices[0];
      return {
        text: choice?.message?.content ?? '',
        stopReason: mapStopReason(choice?.finish_reason),
        inputTokens: response.usage?.prompt_tokens,
      };
    } catch (error) {
      wrapError(error);
    }
  }

  // OpenAI has no .stream().finalMessage() equivalent; delegate to createMessage
  async streamMessage(params: AIRequestParams): Promise<AIResponse> {
    return this.createMessage(params);
  }
}
