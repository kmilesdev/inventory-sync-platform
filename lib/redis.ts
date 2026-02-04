import Redis from 'ioredis'

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined
}

function createRedisClient(): Redis | null {
  const redisUrl = process.env.REDIS_URL

  if (!redisUrl) {
    console.warn('REDIS_URL not configured - Redis features will be disabled')
    return null
  }

  try {
    return new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    })
  } catch (error) {
    console.error('Failed to create Redis client:', error)
    return null
  }
}

export const redis = globalForRedis.redis ?? createRedisClient()

if (process.env.NODE_ENV !== 'production' && redis) {
  globalForRedis.redis = redis
}

export function isRedisAvailable(): boolean {
  return redis !== null
}

export async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  if (!redis) {
    return fetcher()
  }

  try {
    const cached = await redis.get(key)
    if (cached) {
      return JSON.parse(cached) as T
    }

    const data = await fetcher()
    await redis.setex(key, ttlSeconds, JSON.stringify(data))
    return data
  } catch (error) {
    console.error('Cache error:', error)
    return fetcher()
  }
}

const ITEM_LOCK_TTL_SECONDS = 5

export async function acquireItemLock(
  itemId: string,
  ttlSeconds: number = ITEM_LOCK_TTL_SECONDS
): Promise<boolean> {
  if (!redis) {
    return true
  }

  const lockKey = `item:${itemId}:lock`
  const result = await redis.set(lockKey, Date.now().toString(), 'EX', ttlSeconds, 'NX')
  return result === 'OK'
}

export async function releaseItemLock(itemId: string): Promise<void> {
  if (!redis) {
    return
  }

  const lockKey = `item:${itemId}:lock`
  await redis.del(lockKey)
}

export async function withItemLock<T>(
  itemId: string,
  operation: () => Promise<T>,
  ttlSeconds: number = ITEM_LOCK_TTL_SECONDS,
  maxRetries: number = 3,
  retryDelayMs: number = 100
): Promise<T> {
  if (!redis) {
    return operation()
  }

  let attempts = 0

  while (attempts < maxRetries) {
    const acquired = await acquireItemLock(itemId, ttlSeconds)

    if (acquired) {
      try {
        return await operation()
      } finally {
        await releaseItemLock(itemId)
      }
    }

    attempts++
    if (attempts < maxRetries) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempts))
    }
  }

  throw new Error(`Failed to acquire lock for item ${itemId} after ${maxRetries} attempts`)
}

export async function acquireLock(
  key: string,
  ttlSeconds: number = 30
): Promise<boolean> {
  if (!redis) {
    return true
  }

  const result = await redis.set(`lock:${key}`, '1', 'EX', ttlSeconds, 'NX')
  return result === 'OK'
}

export async function releaseLock(key: string): Promise<void> {
  if (!redis) {
    return
  }

  await redis.del(`lock:${key}`)
}
