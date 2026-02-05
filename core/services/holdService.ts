import { prisma } from '@/lib/db'
import { withItemLock } from '@/lib/redis'
import { ItemStatus, InventoryEventType, HoldChannel } from '@prisma/client'
import { checkIdempotency } from '@/lib/idempotency'
import { logger } from '@/lib/logger'
import { getConfig, HoldPolicy } from '@/lib/config'

export interface ReserveOptions {
  channel?: HoldChannel
  source?: string
  idempotencyKey?: string
  userId?: string
}

export interface OverrideOptions {
  reason: string
  overriddenBy: string
  overrideType: 'MANAGER_OVERRIDE'
}

export interface SellWithHoldCheckResult {
  canSell: boolean
  blocked: boolean
  reason?: string
  holdId?: string
  holdChannel?: HoldChannel
  requiresOverride?: boolean
}

const DEFAULT_HOLD_TTL_MINUTES = 15

export const holdService = {
  async reserveItem(
    itemId: string,
    ttlMinutes: number = DEFAULT_HOLD_TTL_MINUTES,
    reason?: string,
    options?: ReserveOptions
  ) {
    if (options?.idempotencyKey) {
      const check = await checkIdempotency(options.idempotencyKey)
      if (check.exists) {
        logger.info('Idempotent reserve operation skipped', { itemId, idempotencyKey: options.idempotencyKey })
        const hold = await prisma.hold.findFirst({
          where: { itemId, expiresAt: { gt: new Date() } },
        })
        return hold
      }
    }

    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUniqueOrThrow({
          where: { id: itemId },
        })

        if (item.status !== ItemStatus.IN_STOCK) {
          throw new Error(`Cannot reserve item with status ${item.status}`)
        }

        const existingHold = await tx.hold.findFirst({
          where: {
            itemId,
            expiresAt: { gt: new Date() },
          },
        })

        if (existingHold) {
          logger.info('Item already has an active hold', { itemId })
          return existingHold
        }

        const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000)
        const channel = options?.channel || HoldChannel.ONLINE

        const hold = await tx.hold.create({
          data: {
            itemId,
            expiresAt,
            reason,
            channel,
            source: options?.source,
            userId: options?.userId,
          },
        })

        await tx.item.update({
          where: { id: itemId },
          data: { status: ItemStatus.RESERVED },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.RESERVED,
            itemId,
            locationId: item.locationId,
            source: options?.source || 'system',
            idempotencyKey: options?.idempotencyKey,
            metadata: {
              holdId: hold.id,
              expiresAt: expiresAt.toISOString(),
              ttlMinutes,
              reason,
              channel,
              userId: options?.userId,
            },
          },
        })

        return hold
      })
    })
  },

  async checkSellPermission(
    itemId: string,
    sellChannel: HoldChannel,
    isManagerOverride: boolean = false
  ): Promise<SellWithHoldCheckResult> {
    const config = getConfig()
    const policy = config.inventory.holdPolicy

    const activeHold = await prisma.hold.findFirst({
      where: {
        itemId,
        expiresAt: { gt: new Date() },
      },
    })

    if (!activeHold) {
      return { canSell: true, blocked: false }
    }

    if (isManagerOverride) {
      return { 
        canSell: true, 
        blocked: false,
        holdId: activeHold.id,
        holdChannel: activeHold.channel,
      }
    }

    if (policy === 'FIRST_ACTION_WINS') {
      return {
        canSell: false,
        blocked: true,
        reason: `Item is held (${activeHold.channel}). First action wins policy in effect.`,
        holdId: activeHold.id,
        holdChannel: activeHold.channel,
        requiresOverride: true,
      }
    }

    if (policy === 'IN_STORE_WINS') {
      if (sellChannel === HoldChannel.IN_STORE && 
          (activeHold.channel === HoldChannel.ONLINE || activeHold.channel === HoldChannel.PHONE)) {
        return {
          canSell: true,
          blocked: false,
          holdId: activeHold.id,
          holdChannel: activeHold.channel,
          reason: 'In-store sale overrides online/phone hold per policy',
        }
      }

      if (sellChannel === activeHold.channel) {
        return {
          canSell: true,
          blocked: false,
          holdId: activeHold.id,
          holdChannel: activeHold.channel,
        }
      }

      return {
        canSell: false,
        blocked: true,
        reason: `Item is held (${activeHold.channel}). Cannot override with ${sellChannel} channel.`,
        holdId: activeHold.id,
        holdChannel: activeHold.channel,
        requiresOverride: true,
      }
    }

    return { canSell: false, blocked: true, requiresOverride: true }
  },

  async overrideHold(
    itemId: string,
    override: OverrideOptions,
    source?: string
  ) {
    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUniqueOrThrow({
          where: { id: itemId },
        })

        const activeHold = await tx.hold.findFirst({
          where: {
            itemId,
            expiresAt: { gt: new Date() },
          },
          include: { user: { select: { email: true, name: true } } },
        })

        if (!activeHold) {
          throw new Error('No active hold to override')
        }

        await tx.hold.delete({
          where: { id: activeHold.id },
        })

        await tx.item.update({
          where: { id: itemId },
          data: { status: ItemStatus.IN_STOCK },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.RELEASED,
            itemId,
            locationId: item.locationId,
            source: source || 'manager-override',
            metadata: {
              holdId: activeHold.id,
              overrideType: override.overrideType,
              overrideReason: override.reason,
              overriddenBy: override.overriddenBy,
              originalChannel: activeHold.channel,
              originalReason: activeHold.reason,
              originalUserId: activeHold.userId,
            },
          },
        })

        logger.info('Hold overridden by manager', {
          itemId,
          holdId: activeHold.id,
          overriddenBy: override.overriddenBy,
          reason: override.reason,
        })

        return { overridden: true, holdId: activeHold.id }
      })
    })
  },

  async releaseHold(itemId: string, source?: string) {
    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUniqueOrThrow({
          where: { id: itemId },
        })

        const holds = await tx.hold.findMany({
          where: { itemId },
        })

        if (holds.length === 0) {
          throw new Error('No holds found for this item')
        }

        await tx.hold.deleteMany({
          where: { itemId },
        })

        await tx.item.update({
          where: { id: itemId },
          data: { status: ItemStatus.IN_STOCK },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.RELEASED,
            itemId,
            locationId: item.locationId,
            source: source || 'system',
            metadata: {
              releasedHolds: holds.map((h) => h.id),
            },
          },
        })

        return { released: holds.length }
      })
    })
  },

  async isHeld(itemId: string): Promise<boolean> {
    const hold = await prisma.hold.findFirst({
      where: {
        itemId,
        expiresAt: { gt: new Date() },
      },
    })

    return hold !== null
  },

  async getActiveHold(itemId: string) {
    return prisma.hold.findFirst({
      where: {
        itemId,
        expiresAt: { gt: new Date() },
      },
    })
  },

  async cleanupExpiredHolds(source?: string) {
    const expiredHolds = await prisma.hold.findMany({
      where: {
        expiresAt: { lte: new Date() },
      },
      include: { item: true },
    })

    let releasedCount = 0

    for (const hold of expiredHolds) {
      try {
        await withItemLock(hold.itemId, async () => {
          await prisma.$transaction(async (tx) => {
            await tx.hold.delete({
              where: { id: hold.id },
            })

            if (hold.item.status === ItemStatus.RESERVED) {
              await tx.item.update({
                where: { id: hold.itemId },
                data: { status: ItemStatus.IN_STOCK },
              })

              await tx.inventoryEvent.create({
                data: {
                  type: InventoryEventType.RELEASED,
                  itemId: hold.itemId,
                  locationId: hold.item.locationId,
                  source: source || 'system',
                  metadata: {
                    reason: 'Hold expired',
                    holdId: hold.id,
                    expiredAt: hold.expiresAt.toISOString(),
                  },
                },
              })
            }

            releasedCount++
          })
        })
      } catch (error) {
        console.error(`Failed to cleanup hold ${hold.id}:`, error)
      }
    }

    return { releasedCount }
  },
}

export async function cleanupExpiredHolds(source?: string) {
  const result = await holdService.cleanupExpiredHolds(source)
  return result.releasedCount
}
