import type { AIRequestParams, ProviderConfig, AIResponse } from './provider-types';
import { getAdapter } from './providers';

// ---------------------------------------------------------------------------
// Token Budget Rate Limiter
// ---------------------------------------------------------------------------
// Prevents exceeding per-minute input token rate limits by tracking
// estimated token usage in a sliding window and gating new API calls when the
// budget would be exceeded. Calls queue transparently and resume when budget
// frees up. Works for both Anthropic and OpenAI providers.
// ---------------------------------------------------------------------------

interface TokenBudgetConfig {
  /** Max input tokens per window. Default: 85% of 450K = 382,500 */
  budgetPerWindow: number;
  /** Sliding window duration in ms (default: 60,000 = 1 minute) */
  windowMs: number;
  /** Max time a call will wait for budget before throwing (ms) */
  maxWaitMs: number;
  /** Polling interval when waiting for budget to free up (ms) */
  pollIntervalMs: number;
}

interface UsageRecord {
  timestamp: number;
  estimatedTokens: number;
  actualTokens?: number;
}

export interface UsageHandle {
  /** Call after API response to record actual token usage for calibration */
  recordActual(actualTokens: number): void;
  /** Call if the API call fails to release the reserved budget */
  release(): void;
}

interface QueueEntry {
  resolve: () => void;
  reject: (reason: Error) => void;
  tokensNeeded: number;
  enqueuedAt: number;
}

const DEFAULT_CONFIG: TokenBudgetConfig = {
  budgetPerWindow: 382_500,  // 85% of 450,000
  windowMs: 60_000,
  maxWaitMs: 120_000,
  pollIntervalMs: 1_000,
};

export class TokenBudgetLimiter {
  private config: TokenBudgetConfig;
  private usageLog: UsageRecord[] = [];
  private waitQueue: QueueEntry[] = [];
  private processingTimer: ReturnType<typeof setInterval> | null = null;
  private callCount = 0;

  constructor(config?: Partial<TokenBudgetConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /** Prune expired records from the usage log */
  private prune(): void {
    const cutoff = Date.now() - this.config.windowMs;
    const firstValid = this.usageLog.findIndex(r => r.timestamp >= cutoff);
    if (firstValid === -1) {
      this.usageLog.length = 0;
    } else if (firstValid > 0) {
      this.usageLog.splice(0, firstValid);
    }
  }

  /** Get current token usage in the rolling window */
  getWindowUsage(): number {
    this.prune();
    return this.usageLog.reduce(
      (sum, r) => sum + (r.actualTokens ?? r.estimatedTokens),
      0
    );
  }

  /** Check if `tokensNeeded` can fit within the remaining budget */
  hasCapacity(tokensNeeded: number): boolean {
    return this.getWindowUsage() + tokensNeeded <= this.config.budgetPerWindow;
  }

  /** Record usage and return a handle for updating actuals */
  private recordAndReturnHandle(estimatedTokens: number): UsageHandle {
    const record: UsageRecord = {
      timestamp: Date.now(),
      estimatedTokens,
    };
    this.usageLog.push(record);

    return {
      recordActual: (actualTokens: number) => {
        record.actualTokens = actualTokens;
        // If actuals were much lower, try to wake queued callers
        if (actualTokens < estimatedTokens) {
          this.processWaitQueue();
        }
      },
      release: () => {
        // Remove the record entirely to free the budget
        const idx = this.usageLog.indexOf(record);
        if (idx !== -1) this.usageLog.splice(idx, 1);
        this.processWaitQueue();
      },
    };
  }

  /**
   * Acquire budget for an API call. Returns a handle to record actual usage.
   * If budget is exhausted, the promise blocks until enough budget expires
   * from the sliding window, or maxWaitMs is exceeded.
   */
  async acquire(estimatedTokens: number): Promise<UsageHandle> {
    this.prune();

    // Fast path: budget available and no one waiting (preserve FIFO order)
    if (this.waitQueue.length === 0 && this.hasCapacity(estimatedTokens)) {
      return this.recordAndReturnHandle(estimatedTokens);
    }

    // Slow path: queue and wait
    return new Promise<UsageHandle>((resolve, reject) => {
      const entry: QueueEntry = {
        resolve: () => resolve(this.recordAndReturnHandle(estimatedTokens)),
        reject,
        tokensNeeded: estimatedTokens,
        enqueuedAt: Date.now(),
      };
      this.waitQueue.push(entry);

      this.logQueued(estimatedTokens);
      this.startProcessingTimer();
    });
  }

  /** Process the wait queue, serving entries that now fit within budget */
  private processWaitQueue(): void {
    if (this.waitQueue.length === 0) return;

    this.prune();
    const now = Date.now();

    // Process entries FIFO
    while (this.waitQueue.length > 0) {
      const entry = this.waitQueue[0];

      // Check for timeout
      if (now - entry.enqueuedAt > this.config.maxWaitMs) {
        this.waitQueue.shift();
        entry.reject(new Error(
          `Token budget exhausted — waited ${this.config.maxWaitMs}ms. ` +
          `Window usage: ${this.getWindowUsage()}/${this.config.budgetPerWindow}. ` +
          `${this.waitQueue.length} calls still queued.`
        ));
        continue;
      }

      // Check if this entry fits
      if (this.hasCapacity(entry.tokensNeeded)) {
        this.waitQueue.shift();
        entry.resolve();
      } else {
        // Can't serve this entry yet; stop (FIFO ordering)
        break;
      }
    }

    // Stop timer if queue is empty
    if (this.waitQueue.length === 0) {
      this.stopProcessingTimer();
    }
  }

  private startProcessingTimer(): void {
    if (this.processingTimer) return;
    this.processingTimer = setInterval(
      () => this.processWaitQueue(),
      this.config.pollIntervalMs
    );
  }

  private stopProcessingTimer(): void {
    if (this.processingTimer) {
      clearInterval(this.processingTimer);
      this.processingTimer = null;
    }
  }

  /** Get stats for logging/debugging */
  getStats(): { windowUsage: number; budget: number; queueDepth: number; utilizationPct: number } {
    const windowUsage = this.getWindowUsage();
    return {
      windowUsage,
      budget: this.config.budgetPerWindow,
      queueDepth: this.waitQueue.length,
      utilizationPct: Math.round((windowUsage / this.config.budgetPerWindow) * 100),
    };
  }

  private logQueued(estimatedTokens: number): void {
    const stats = this.getStats();
    console.log(
      `[token-budget] Queuing call (~${estimatedTokens} tokens). ` +
      `Window: ${stats.windowUsage}/${stats.budget} (${stats.utilizationPct}%), ` +
      `${stats.queueDepth} waiting`
    );
  }

  private logAcquire(estimatedTokens: number): void {
    this.callCount++;
    if (this.callCount % 5 === 0) {
      const stats = this.getStats();
      console.log(
        `[token-budget] Stats: ${stats.utilizationPct}% utilization, ` +
        `${stats.queueDepth} queued, ${stats.windowUsage}/${stats.budget} tokens`
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Token Estimation (provider-agnostic)
// ---------------------------------------------------------------------------

export function estimateInputTokens(params: AIRequestParams): number {
  let totalChars = 0;

  // System prompt
  if (params.system) {
    totalChars += params.system.length;
  }

  // Messages
  for (const msg of params.messages) {
    if (typeof msg.content === 'string') {
      totalChars += msg.content.length;
    } else if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (block.type === 'text') {
          totalChars += block.text.length;
        } else if (block.type === 'document') {
          // PDF documents: conservatively estimate tokens from base64 length
          totalChars += block.base64.length * 2;
        } else if (block.type === 'image') {
          // Image: fixed estimate (~1600 tokens)
          totalChars += 6400;
        }
      }
    }
  }

  // chars / 4 is standard rough estimate for English text → tokens
  // Add 10% overhead for message framing, special tokens, etc.
  return Math.ceil((totalChars / 4) * 1.1);
}

// ---------------------------------------------------------------------------
// Module-level singleton
// ---------------------------------------------------------------------------

export const tokenBudget = new TokenBudgetLimiter();

// ---------------------------------------------------------------------------
// Rate-limited call — provider-agnostic
// ---------------------------------------------------------------------------

export async function rateLimitedCall(
  params: AIRequestParams,
  config: ProviderConfig,
  mode: 'stream' | 'create' = 'create',
): Promise<AIResponse> {
  const estimated = estimateInputTokens(params);
  const handle = await tokenBudget.acquire(estimated);

  try {
    const adapter = getAdapter(config);
    // Override model from config
    const callParams = { ...params, model: config.model };
    const response = mode === 'stream'
      ? await adapter.streamMessage(callParams)
      : await adapter.createMessage(callParams);

    if (response.inputTokens) {
      handle.recordActual(response.inputTokens);
    }
    return response;
  } catch (error) {
    handle.release();
    throw error;
  }
}
