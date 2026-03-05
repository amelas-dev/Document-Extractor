import crypto from 'crypto';

interface CacheEntry {
  result: unknown;
  timestamp: number;
}

const cache = new Map<string, CacheEntry>();
const TTL = 24 * 60 * 60 * 1000; // 24 hours — financial documents don't change
const MAX_ENTRIES = 200;

export function getCacheKey(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function getCachedResult(key: string): unknown | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > TTL) {
    cache.delete(key);
    return null;
  }
  return entry.result;
}

export function setCachedResult(key: string, result: unknown): void {
  cache.set(key, { result, timestamp: Date.now() });

  // Evict oldest entries if cache grows too large
  if (cache.size > MAX_ENTRIES) {
    const oldest = [...cache.entries()]
      .sort((a, b) => a[1].timestamp - b[1].timestamp);
    for (let i = 0; i < 50; i++) {
      cache.delete(oldest[i][0]);
    }
  }
}
