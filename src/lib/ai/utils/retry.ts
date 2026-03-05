import { ProviderAPIError } from '../provider-types';

export function isOverloadedError(error: unknown): boolean {
  if (error instanceof ProviderAPIError && error.status === 529) return true;
  if (error instanceof Error && error.message?.toLowerCase().includes('overloaded')) return true;
  return false;
}

/** Walks the error cause chain collecting messages and codes for retryable-error detection. */
export function getErrorChainInfo(error: unknown): { messages: string[]; codes: string[] } {
  const messages: string[] = [];
  const codes: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    if (current instanceof Error) {
      if (current.message) messages.push(current.message.toLowerCase());
      if ('code' in current && typeof (current as Record<string, unknown>).code === 'string') {
        codes.push((current as Record<string, unknown>).code as string);
      }
      current = current.cause;
    } else {
      break;
    }
  }
  return { messages, codes };
}

/** Determines if an error is transient and worth retrying. Non-transient errors (auth, bad request, parse errors) fail immediately. */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof ProviderAPIError && error.isConnectionError) {
    return true;
  }
  if (error instanceof ProviderAPIError) {
    const status = error.status;
    if (status === 429 || status === 529 || status === 500 || status === 502 || status === 503) return true;
    return false;
  }
  if (error instanceof Error) {
    const { messages, codes } = getErrorChainInfo(error);

    if (codes.some(code => code === 'UND_ERR_SOCKET' || code === 'UND_ERR_CONNECT_TIMEOUT')) {
      return true;
    }

    const retryablePatterns = [
      'econnreset', 'etimedout', 'econnrefused', 'epipe',
      'socket hang up', 'network', 'fetch failed',
      'terminated', 'other side closed',
    ];
    for (const msg of messages) {
      if (retryablePatterns.some(pattern => msg.includes(pattern))) {
        return true;
      }
    }
  }
  return false;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  opts: { maxRetries?: number; initialDelayMs?: number } = {}
): Promise<T> {
  const { maxRetries = 3, initialDelayMs = 3000 } = opts;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries && isRetryableError(error)) {
        const baseDelay = isOverloadedError(error) ? Math.max(initialDelayMs, 5000) : initialDelayMs;
        const jitter = 0.5 + Math.random() * 0.5;
        const delay = Math.round(baseDelay * Math.pow(2, attempt) * jitter);
        console.warn(`Retry ${attempt + 1}/${maxRetries} after ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        throw error;
      }
    }
  }

  throw lastError;
}

export function isInputTooLargeError(error: unknown): boolean {
  if (error instanceof ProviderAPIError) {
    if (error.status === 413) return true;
    const msg = error.message?.toLowerCase() ?? '';
    if (
      msg.includes('too large') ||
      msg.includes('too many pages') ||
      msg.includes('exceeds') ||
      msg.includes('prompt is too long') ||
      (msg.includes('maximum') && msg.includes('page')) ||
      (msg.includes('maximum') && msg.includes('token'))
    ) return true;
  }
  return false;
}
