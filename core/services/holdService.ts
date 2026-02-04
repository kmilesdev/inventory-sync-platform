import { prisma } from '@/lib/db'
import { withItemLock } from '@/lib/redis'
import { ItemStatus, InventoryEventType } from '@prisma/client'
import { checkIdempotency } from '@/lib/idempotency'
import { logger } from '@/lib/logger'

export interface ReserveOptions {
  channel?: string
  source?: string
  idempotencyKey?: string
}

export const holdService = {
  async reserveItem(
    itemId: string,
    ttlMinutes: number,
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

        const hold = await tx.hold.create({
          data: {
            itemId,
            expiresAt,
            reason,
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
              channel: options?.channel,
            },
          },
        })

        return hold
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
