import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getRedisClient } from '@/lib/redis'
import { logger } from '@/lib/logger'

interface HealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy'
  timestamp: string
  version: string
  uptime: number
  checks: {
    database: { status: string; latencyMs?: number; error?: string }
    redis: { status: string; latencyMs?: number; error?: string }
  }
}

const startTime = Date.now()

export async function GET() {
  const health: HealthCheck = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    uptime: Math.floor((Date.now() - startTime) / 1000),
    checks: {
      database: { status: 'unknown' },
      redis: { status: 'unknown' },
    },
  }

  const dbStart = Date.now()
  try {
    await prisma.$queryRaw`SELECT 1`
    health.checks.database = {
      status: 'healthy',
      latencyMs: Date.now() - dbStart,
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error'
    health.checks.database = {
      status: 'unhealthy',
      error: errorMsg,
    }
    health.status = 'unhealthy'
    logger.error('Health check: database unhealthy', { error: errorMsg })
  }

  const redisStart = Date.now()
  try {
    const redis = getRedisClient()
    if (redis) {
      await redis.ping()
      health.checks.redis = {
        status: 'healthy',
        latencyMs: Date.now() - redisStart,
      }
    } else {
      health.checks.redis = {
        status: 'not_configured',
      }
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error'
    health.checks.redis = {
      status: 'unhealthy',
      error: errorMsg,
    }
    if (health.status === 'healthy') {
      health.status = 'degraded'
    }
    logger.warn('Health check: redis unhealthy', { error: errorMsg })
  }

  const statusCode = health.status === 'unhealthy' ? 503 : 200

  logger.debug('Health check completed', { 
    status: health.status,
    dbLatency: health.checks.database.latencyMs,
    redisLatency: health.checks.redis.latencyMs,
  })

  return NextResponse.json(health, { status: statusCode })
}
