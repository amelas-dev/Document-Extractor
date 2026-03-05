import type { AIContentBlock } from '../provider-types';

/**
 * Content input type — either raw text or pre-built content blocks (for vision/PDF paths).
 */
export type ContentInput =
  | { kind: 'text'; text: string }
  | { kind: 'blocks'; blocks: AIContentBlock[] };

/**
 * Build the message content for an API call, unifying the text and vision paths.
 *
 * - Text path: concatenates userPrompt + separator + document text as a single string
 * - Vision path: appends the text prompt to the content blocks array
 */
export function buildMessageContent(
  input: ContentInput,
  userPrompt: string
): string | AIContentBlock[] {
  if (input.kind === 'text') {
    return `${userPrompt}\n\n--- DOCUMENT CONTENT ---\n${input.text}`;
  }
  return [...input.blocks, { type: 'text' as const, text: userPrompt }];
}
