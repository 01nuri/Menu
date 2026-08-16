import Redis from 'ioredis';
import { logger } from './logger';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

export const redis = new Redis(REDIS_URL, {
  lazyConnect: true,
  retryStrategy: (times: number) => {
    if (times > 3) {
      logger.warn('Redis bağlantısı kurulamadı, bellek içi moda geçiliyor.');
      return null; // Retry'ı durdur
    }
    return Math.min(times * 100, 3000);
  },
  enableOfflineQueue: false,
});

redis.on('connect', () => logger.info('Redis bağlantısı kuruldu'));
redis.on('error', (err: Error) => logger.warn('Redis hatası (non-fatal):', err.message));

// Fallback: Redis yoksa in-memory Map kullan
const memoryFallback = new Map<string, string>();

export async function redisSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  try {
    await redis.set(key, value, 'EX', ttlSeconds);
  } catch {
    memoryFallback.set(key, value);
    // TTL simülasyonu için timeout
    setTimeout(() => memoryFallback.delete(key), ttlSeconds * 1000);
  }
}

export async function redisGet(key: string): Promise<string | null> {
  try {
    return await redis.get(key);
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}
