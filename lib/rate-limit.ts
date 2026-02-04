import { redis } from './redis'
import { logger } from './logger'

interface RateLimitResult {
  success: boolean
  remaining: number
  reset: number
}

interface RateLimitConfig {
  windowMs: number
  max: number
}

const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 60 * 1000,
  max: 60,
}

const WEBHOOK_CONFIG: RateLimitConfig = {
  windowMs: 60 * 1000,
  max: 100,
}

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig = DEFAULT_CONFIG
): Promise<RateLimitResult> {
  if (!redis) {
    return { success: true, remaining: config.max, reset: 0 }
  }

  const key = `ratelimit:${identifier}`
  const now = Date.now()
  const windowStart = now - config.windowMs

  try {
    await redis.zremrangebyscore(key, 0, windowStart)
    
    const count = await redis.zcard(key)
    
    if (count >= config.max) {
      const oldestEntry = await redis.zrange(key, 0, 0, 'WITHSCORES')
      const resetTime = oldestEntry.length >= 2 
        ? Math.ceil((parseInt(oldestEntry[1]) + config.windowMs - now) / 1000)
        : Math.ceil(config.windowMs / 1000)
      
      logger.warn('Rate limit exceeded', { identifier, count, max: config.max })
      
      return {
        success: false,
        remaining: 0,
        reset: resetTime,
      }
    }

    await redis.zadd(key, now, `${now}-${Math.random()}`)
    await redis.expire(key, Math.ceil(config.windowMs / 1000))

    return {
      success: true,
      remaining: config.max - count - 1,
      reset: Math.ceil(config.windowMs / 1000),
    }
  } catch (error) {
    logger.error('Rate limit check failed', error)
    return { success: true, remaining: config.max, reset: 0 }
  }
}

export async function checkWebhookRateLimit(source: string): Promise<RateLimitResult> {
  return checkRateLimit(`webhook:${source}`, WEBHOOK_CONFIG)
}

export async function isWebhookReplay(
  webhookId: string,
  ttlSeconds: number = 86400
): Promise<boolean> {
  if (!redis) {
    return false
  }

  const key = `webhook:replay:${webhookId}`

  try {
    const exists = await redis.exists(key)
    
    if (exists) {
      logger.warn('Webhook replay detected', { webhookId })
      return true
    }

    await redis.setex(key, ttlSeconds, '1')
    return false
  } catch (error) {
    logger.error('Webhook replay check failed', error)
    return false
  }
}

export function getRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Remaining': result.remaining.toString(),
    'X-RateLimit-Reset': result.reset.toString(),
    ...(result.success ? {} : { 'Retry-After': result.reset.toString() }),
  }
}
