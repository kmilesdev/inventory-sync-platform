import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getConfig } from '@/lib/config'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'

export async function verifyAndParseWebhook(
  request: NextRequest,
  topic: string
): Promise<{ valid: false; error: NextResponse } | { valid: true; body: unknown; eventId: string; shopDomain: string; orgId: string | null }> {
  const config = getConfig()
  const secret = config.shopify.webhookSecret

  if (!secret) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'SHOPIFY_WEBHOOK_SECRET not configured' },
        { status: 500 }
      ),
    }
  }

  const hmacHeader = request.headers.get('x-shopify-hmac-sha256')
  const shopifyTopic = request.headers.get('x-shopify-topic')
  const webhookId = request.headers.get('x-shopify-webhook-id')
  const shopDomain = request.headers.get('x-shopify-shop-domain') || ''

  if (!hmacHeader) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'Missing X-Shopify-Hmac-Sha256 header' },
        { status: 401 }
      ),
    }
  }

  if (!webhookId) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'Missing X-Shopify-Webhook-Id header' },
        { status: 400 }
      ),
    }
  }

  const rawBody = await request.text()

  const hash = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('base64')

  const isValid = crypto.timingSafeEqual(
    Buffer.from(hash),
    Buffer.from(hmacHeader)
  )

  if (!isValid) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'Invalid webhook signature' },
        { status: 401 }
      ),
    }
  }

  if (shopifyTopic && shopifyTopic !== topic) {
    return {
      valid: false,
      error: NextResponse.json(
        { error: `Unexpected topic: ${shopifyTopic}, expected: ${topic}` },
        { status: 400 }
      ),
    }
  }

  let body: unknown
  try {
    body = JSON.parse(rawBody)
  } catch {
    return {
      valid: false,
      error: NextResponse.json(
        { error: 'Invalid JSON body' },
        { status: 400 }
      ),
    }
  }

  const org = await prisma.org.findFirst({
    where: {
      locations: {
        some: {
          externalSystem: 'shopify',
        },
      },
    },
    select: { id: true },
  })

  return { valid: true, body, eventId: webhookId, shopDomain, orgId: org?.id || null }
}

export async function checkIdempotency(
  eventId: string,
  topic: string,
  orgId: string
): Promise<{ isDuplicate: boolean }> {
  const existing = await prisma.webhookEvent.findUnique({
    where: {
      eventId_orgId: { eventId, orgId },
    },
  })

  if (existing) {
    logger.debug('Webhook already processed', { eventId, topic, orgId })
    return { isDuplicate: true }
  }

  return { isDuplicate: false }
}

export async function markEventProcessed(
  eventId: string,
  topic: string,
  orgId: string,
  payload?: unknown
): Promise<void> {
  try {
    await prisma.webhookEvent.create({
      data: {
        eventId,
        topic,
        source: 'shopify',
        orgId,
        payload: payload as object,
      },
    })
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      logger.debug('Webhook event already recorded', { eventId, topic, orgId })
      return
    }
    throw error
  }
}
