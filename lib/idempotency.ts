import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'
import { randomUUID } from 'crypto'

export function generateIdempotencyKey(
  operation: string,
  ...args: (string | number | undefined)[]
): string {
  const parts = [operation, ...args.filter(Boolean)].join(':')
  return `${parts}:${randomUUID()}`
}

export function buildIdempotencyKey(
  operation: string,
  itemId: string,
  timestamp?: string | number
): string {
  const ts = timestamp ?? Date.now()
  return `${operation}:${itemId}:${ts}`
}

export async function checkIdempotency(
  idempotencyKey: string
): Promise<{ exists: boolean; eventId?: string }> {
  const existing = await prisma.inventoryEvent.findUnique({
    where: { idempotencyKey },
    select: { id: true },
  })

  if (existing) {
    logger.debug('Idempotency hit', { idempotencyKey, eventId: existing.id })
    return { exists: true, eventId: existing.id }
  }

  return { exists: false }
}

export async function withIdempotency<T>(
  idempotencyKey: string,
  operation: () => Promise<T>,
  onDuplicate?: (eventId: string) => Promise<T>
): Promise<{ result: T; wasDuplicate: boolean }> {
  const check = await checkIdempotency(idempotencyKey)

  if (check.exists && check.eventId) {
    if (onDuplicate) {
      const result = await onDuplicate(check.eventId)
      return { result, wasDuplicate: true }
    }
    throw new Error(`Duplicate operation: ${idempotencyKey}`)
  }

  const result = await operation()
  return { result, wasDuplicate: false }
}

export async function isWebhookProcessed(
  eventId: string,
  orgId: string
): Promise<boolean> {
  const existing = await prisma.webhookEvent.findFirst({
    where: {
      eventId,
      orgId,
    },
  })

  return existing !== null
}

export async function markWebhookProcessed(
  eventId: string,
  topic: string,
  source: string,
  orgId: string,
  payload?: unknown
): Promise<void> {
  await prisma.webhookEvent.create({
    data: {
      eventId,
      topic,
      source,
      orgId,
      payload: payload as object,
    },
  })
}
