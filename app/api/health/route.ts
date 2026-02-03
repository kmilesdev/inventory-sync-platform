import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { redis } from '@/lib/redis'

export async function GET() {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      database: 'unknown',
      redis: 'unknown',
    },
  }

  try {
    await prisma.$queryRaw`SELECT 1`
    health.services.database = 'connected'
  } catch (error) {
    health.services.database = 'disconnected'
    health.status = 'degraded'
  }

  try {
    if (redis) {
      await redis.ping()
      health.services.redis = 'connected'
    } else {
      health.services.redis = 'not configured'
    }
  } catch (error) {
    health.services.redis = 'disconnected'
  }

  return NextResponse.json(health)
}
