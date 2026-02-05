import crypto from 'crypto'
import { prisma } from '@/lib/db'
import { InventoryEventType } from '@prisma/client'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export interface AuditEventData {
  type: InventoryEventType
  itemId: string
  locationId: string
  source?: string
  idempotencyKey?: string
  metadata?: Record<string, unknown>
  actorId?: string
  actorEmail?: string
}

function computeHash(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex')
}

interface StoredEvent {
  id: string
  type: InventoryEventType
  itemId: string
  locationId: string
  source: string | null
  metadata: unknown
  actorId: string | null
  prevHash: string | null
  createdAt: Date
}

function buildHashPayload(event: StoredEvent): string {
  return JSON.stringify({
    id: event.id,
    type: event.type,
    itemId: event.itemId,
    locationId: event.locationId,
    source: event.source,
    metadata: event.metadata,
    actorId: event.actorId,
    prevHash: event.prevHash,
    createdAt: event.createdAt.toISOString(),
  })
}

export async function createAuditedEvent(
  orgId: string,
  event: AuditEventData
): Promise<{ id: string; currentHash: string }> {
  const tamperEvidentEnabled = await isFeatureEnabled(orgId, PREMIUM_FEATURES.TAMPER_EVIDENT_LOGS)

  if (!tamperEvidentEnabled) {
    const created = await prisma.inventoryEvent.create({
      data: {
        type: event.type,
        itemId: event.itemId,
        locationId: event.locationId,
        source: event.source,
        idempotencyKey: event.idempotencyKey,
        metadata: event.metadata,
        actorId: event.actorId,
        actorEmail: event.actorEmail,
      },
    })
    return { id: created.id, currentHash: '' }
  }

  const lastEvent = await prisma.inventoryEvent.findFirst({
    where: {
      item: { location: { orgId } },
      currentHash: { not: null },
    },
    orderBy: { createdAt: 'desc' },
    select: { currentHash: true },
  })

  const prevHash = lastEvent?.currentHash || null

  const created = await prisma.inventoryEvent.create({
    data: {
      type: event.type,
      itemId: event.itemId,
      locationId: event.locationId,
      source: event.source,
      idempotencyKey: event.idempotencyKey,
      metadata: event.metadata,
      actorId: event.actorId,
      actorEmail: event.actorEmail,
      prevHash,
    },
  })

  const payload = buildHashPayload({
    id: created.id,
    type: created.type,
    itemId: created.itemId,
    locationId: created.locationId,
    source: created.source,
    metadata: created.metadata,
    actorId: created.actorId,
    prevHash: created.prevHash,
    createdAt: created.createdAt,
  })
  const currentHash = computeHash(payload)

  await prisma.inventoryEvent.update({
    where: { id: created.id },
    data: { currentHash },
  })

  return { id: created.id, currentHash }
}

export interface IntegrityCheckResult {
  valid: boolean
  totalEvents: number
  checkedEvents: number
  tamperedEvents: number
  brokenChainAt?: {
    eventId: string
    issue: 'chain_break' | 'hash_mismatch'
    expectedPrevHash: string | null
    actualPrevHash: string | null
    createdAt: Date
  }
  genesisEvent?: { id: string; createdAt: Date }
  latestEvent?: { id: string; currentHash: string; createdAt: Date }
}

export async function verifyAuditChainIntegrity(
  orgId: string,
  options?: { limit?: number }
): Promise<IntegrityCheckResult> {
  const limit = options?.limit || 10000

  const events = await prisma.inventoryEvent.findMany({
    where: {
      item: { location: { orgId } },
      currentHash: { not: null },
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: {
      id: true,
      type: true,
      itemId: true,
      locationId: true,
      source: true,
      metadata: true,
      actorId: true,
      prevHash: true,
      currentHash: true,
      createdAt: true,
    },
  })

  if (events.length === 0) {
    return {
      valid: true,
      totalEvents: 0,
      checkedEvents: 0,
      tamperedEvents: 0,
    }
  }

  let prevExpectedHash: string | null = null
  let brokenAt: IntegrityCheckResult['brokenChainAt'] = undefined
  let tamperedCount = 0

  for (let i = 0; i < events.length; i++) {
    const event = events[i]

    if (i === 0) {
      if (event.prevHash !== null) {
        brokenAt = brokenAt || {
          eventId: event.id,
          issue: 'chain_break',
          expectedPrevHash: null,
          actualPrevHash: event.prevHash,
          createdAt: event.createdAt,
        }
      }
    } else {
      if (event.prevHash !== prevExpectedHash) {
        brokenAt = brokenAt || {
          eventId: event.id,
          issue: 'chain_break',
          expectedPrevHash: prevExpectedHash,
          actualPrevHash: event.prevHash,
          createdAt: event.createdAt,
        }
      }
    }

    const payload = buildHashPayload({
      id: event.id,
      type: event.type,
      itemId: event.itemId,
      locationId: event.locationId,
      source: event.source,
      metadata: event.metadata,
      actorId: event.actorId,
      prevHash: event.prevHash,
      createdAt: event.createdAt,
    })
    const recomputedHash = computeHash(payload)

    if (recomputedHash !== event.currentHash) {
      tamperedCount++
      brokenAt = brokenAt || {
        eventId: event.id,
        issue: 'hash_mismatch',
        expectedPrevHash: prevExpectedHash,
        actualPrevHash: event.prevHash,
        createdAt: event.createdAt,
      }
    }

    prevExpectedHash = event.currentHash
  }

  const totalCount = await prisma.inventoryEvent.count({
    where: {
      item: { location: { orgId } },
      currentHash: { not: null },
    },
  })

  return {
    valid: brokenAt === undefined,
    totalEvents: totalCount,
    checkedEvents: events.length,
    tamperedEvents: tamperedCount,
    brokenChainAt: brokenAt,
    genesisEvent: events[0] ? { id: events[0].id, createdAt: events[0].createdAt } : undefined,
    latestEvent: events[events.length - 1] 
      ? { 
          id: events[events.length - 1].id, 
          currentHash: events[events.length - 1].currentHash!, 
          createdAt: events[events.length - 1].createdAt 
        } 
      : undefined,
  }
}

export async function getAuditEventsWithActor(
  orgId: string,
  filters?: {
    itemId?: string
    type?: InventoryEventType
    limit?: number
  }
) {
  const where: Record<string, unknown> = {
    item: { location: { orgId } },
  }
  
  if (filters?.itemId) where.itemId = filters.itemId
  if (filters?.type) where.type = filters.type

  return prisma.inventoryEvent.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: filters?.limit || 100,
    select: {
      id: true,
      type: true,
      itemId: true,
      source: true,
      metadata: true,
      actorId: true,
      actorEmail: true,
      currentHash: true,
      createdAt: true,
      item: { select: { sku: true, title: true } },
    },
  })
}

export async function getEventAuditTrail(eventId: string) {
  const event = await prisma.inventoryEvent.findUnique({
    where: { id: eventId },
    include: {
      item: { select: { sku: true, title: true } },
      location: { select: { name: true } },
    },
  })

  if (!event) return null

  const metadata = event.metadata as Record<string, unknown> | null

  return {
    event,
    who: event.actorEmail || event.actorId || event.source || 'System',
    why: metadata?.reason || metadata?.action || event.type,
    hashChain: {
      prevHash: event.prevHash,
      currentHash: event.currentHash,
    },
  }
}
