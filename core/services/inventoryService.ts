import { prisma } from '@/lib/db'
import { withItemLock } from '@/lib/redis'
import { ItemStatus, InventoryEventType } from '@prisma/client'
import { getConfig, HoldPolicy } from '@/lib/config'
import { checkIdempotency } from '@/lib/idempotency'
import { logger } from '@/lib/logger'

export interface CreateItemInput {
  sku: string
  title: string
  category?: string
  size?: string
  condition?: string
  price: number
  cost?: number
  locationId: string
  externalProductId?: string
  externalVariantId?: string
}

export interface UpdateItemInput {
  title?: string
  category?: string
  size?: string
  condition?: string
  price?: number
  cost?: number
}

export interface SellOptions {
  channel?: string
  source?: string
  isManagerOverride?: boolean
  metadata?: Record<string, unknown>
  idempotencyKey?: string
}

export interface TransferOptions {
  source?: string
  idempotencyKey?: string
}

export interface AdjustOptions {
  source?: string
  idempotencyKey?: string
}

function getHoldPolicy(): HoldPolicy {
  try {
    return getConfig().inventory.holdPolicy
  } catch {
    return 'FIRST_ACTION_WINS'
  }
}

function canSellReservedItem(
  holdChannel: string | undefined,
  sellChannel: string | undefined,
  isManagerOverride: boolean,
  policy: HoldPolicy
): boolean {
  if (isManagerOverride) {
    return true
  }

  if (policy === 'FIRST_ACTION_WINS') {
    return holdChannel === sellChannel || !holdChannel
  }

  if (policy === 'IN_STORE_WINS') {
    return sellChannel === 'in_store'
  }

  return false
}

export const inventoryService = {
  async createItem(input: CreateItemInput, source?: string) {
    return prisma.$transaction(async (tx) => {
      const item = await tx.item.create({
        data: {
          sku: input.sku,
          title: input.title,
          category: input.category,
          size: input.size,
          condition: input.condition,
          price: input.price,
          cost: input.cost,
          locationId: input.locationId,
          externalProductId: input.externalProductId,
          externalVariantId: input.externalVariantId,
          status: ItemStatus.IN_STOCK,
        },
      })

      await tx.inventoryEvent.create({
        data: {
          type: InventoryEventType.CREATED,
          itemId: item.id,
          locationId: item.locationId,
          source: source || 'system',
          metadata: { input },
        },
      })

      return item
    })
  },

  async updateItem(itemId: string, input: UpdateItemInput, source?: string) {
    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const item = await tx.item.update({
          where: { id: itemId },
          data: input,
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.UPDATED,
            itemId: item.id,
            locationId: item.locationId,
            source: source || 'system',
            metadata: { changes: input },
          },
        })

        return item
      })
    })
  },

  async markSold(itemId: string, options?: SellOptions) {
    const policy = getHoldPolicy()

    if (options?.idempotencyKey) {
      const check = await checkIdempotency(options.idempotencyKey)
      if (check.exists) {
        logger.info('Idempotent sell operation skipped', { itemId, idempotencyKey: options.idempotencyKey })
        const item = await prisma.item.findUnique({ where: { id: itemId } })
        return item
      }
    }

    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUniqueOrThrow({
          where: { id: itemId },
        })

        if (item.status === ItemStatus.SOLD) {
          logger.info('Item already sold', { itemId })
          return item
        }

        if (item.status === ItemStatus.RESERVED) {
          const activeHold = await tx.hold.findFirst({
            where: {
              itemId,
              expiresAt: { gt: new Date() },
            },
          })

          if (activeHold) {
            const holdMetadata = await tx.inventoryEvent.findFirst({
              where: {
                itemId,
                type: InventoryEventType.RESERVED,
              },
              orderBy: { createdAt: 'desc' },
            })

            const holdChannel = (holdMetadata?.metadata as Record<string, unknown>)?.channel as string | undefined
            const canSell = canSellReservedItem(
              holdChannel,
              options?.channel,
              options?.isManagerOverride || false,
              policy
            )

            if (!canSell) {
              throw new Error(
                `Cannot sell reserved item. Hold channel: ${holdChannel || 'unknown'}, ` +
                `Sell channel: ${options?.channel || 'unknown'}, Policy: ${policy}`
              )
            }
          }
        }

        if (item.status !== ItemStatus.IN_STOCK && item.status !== ItemStatus.RESERVED) {
          throw new Error(`Cannot sell item with status ${item.status}`)
        }

        await tx.hold.deleteMany({
          where: { itemId },
        })

        const soldItem = await tx.item.update({
          where: { id: itemId },
          data: { status: ItemStatus.SOLD },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.SOLD,
            itemId: soldItem.id,
            locationId: soldItem.locationId,
            source: options?.source || 'system',
            idempotencyKey: options?.idempotencyKey,
            metadata: {
              channel: options?.channel,
              isManagerOverride: options?.isManagerOverride,
              policy,
              ...options?.metadata,
            },
          },
        })

        return soldItem
      })
    })
  },

  async markReturned(
    itemId: string,
    locationId: string,
    source?: string,
    metadata?: Record<string, unknown>
  ) {
    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const item = await tx.item.update({
          where: { id: itemId },
          data: {
            status: ItemStatus.RETURNED,
            locationId,
          },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.RETURNED,
            itemId: item.id,
            locationId,
            source: source || 'system',
            metadata: metadata || {},
          },
        })

        return item
      })
    })
  },

  async transferItem(itemId: string, toLocationId: string, options?: TransferOptions) {
    if (options?.idempotencyKey) {
      const check = await checkIdempotency(options.idempotencyKey)
      if (check.exists) {
        logger.info('Idempotent transfer operation skipped', { itemId, idempotencyKey: options.idempotencyKey })
        const transfer = await prisma.transfer.findFirst({
          where: { itemId },
          orderBy: { createdAt: 'desc' },
        })
        return transfer
      }
    }

    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUniqueOrThrow({
          where: { id: itemId },
        })

        if (item.status !== ItemStatus.IN_STOCK) {
          throw new Error(`Cannot transfer item with status ${item.status}`)
        }

        const fromLocationId = item.locationId

        const transfer = await tx.transfer.create({
          data: {
            itemId,
            fromLocationId,
            toLocationId,
            status: 'IN_TRANSIT',
          },
        })

        await tx.item.update({
          where: { id: itemId },
          data: { status: ItemStatus.IN_TRANSIT },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.TRANSFERRED_OUT,
            itemId,
            locationId: fromLocationId,
            source: options?.source || 'system',
            idempotencyKey: options?.idempotencyKey,
            metadata: { transferId: transfer.id, toLocationId },
          },
        })

        return transfer
      })
    })
  },

  async receiveTransfer(transferId: string, source?: string) {
    const transfer = await prisma.transfer.findUniqueOrThrow({
      where: { id: transferId },
    })

    return withItemLock(transfer.itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const updatedTransfer = await tx.transfer.update({
          where: { id: transferId },
          data: {
            status: 'RECEIVED',
            receivedAt: new Date(),
          },
        })

        const item = await tx.item.update({
          where: { id: updatedTransfer.itemId },
          data: {
            status: ItemStatus.IN_STOCK,
            locationId: updatedTransfer.toLocationId,
          },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.TRANSFERRED_IN,
            itemId: item.id,
            locationId: updatedTransfer.toLocationId,
            source: source || 'system',
            metadata: {
              transferId: updatedTransfer.id,
              fromLocationId: updatedTransfer.fromLocationId,
            },
          },
        })

        return { transfer: updatedTransfer, item }
      })
    })
  },

  async adjustItem(
    itemId: string,
    newStatus: ItemStatus,
    reason: string,
    options?: AdjustOptions
  ) {
    if (options?.idempotencyKey) {
      const check = await checkIdempotency(options.idempotencyKey)
      if (check.exists) {
        logger.info('Idempotent adjust operation skipped', { itemId, idempotencyKey: options.idempotencyKey })
        const item = await prisma.item.findUnique({ where: { id: itemId } })
        return item
      }
    }

    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const oldItem = await tx.item.findUniqueOrThrow({
          where: { id: itemId },
        })

        const item = await tx.item.update({
          where: { id: itemId },
          data: { status: newStatus },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.ADJUSTED,
            itemId: item.id,
            locationId: item.locationId,
            source: options?.source || 'system',
            idempotencyKey: options?.idempotencyKey,
            metadata: {
              reason,
              previousStatus: oldItem.status,
              newStatus,
            },
          },
        })

        return item
      })
    })
  },

  async setLocation(itemId: string, locationId: string, source?: string) {
    return withItemLock(itemId, async () => {
      return prisma.$transaction(async (tx) => {
        const oldItem = await tx.item.findUniqueOrThrow({
          where: { id: itemId },
        })

        const item = await tx.item.update({
          where: { id: itemId },
          data: { locationId },
        })

        await tx.inventoryEvent.create({
          data: {
            type: InventoryEventType.ADJUSTED,
            itemId: item.id,
            locationId,
            source: source || 'system',
            metadata: {
              reason: 'Location change',
              previousLocationId: oldItem.locationId,
              newLocationId: locationId,
            },
          },
        })

        return item
      })
    })
  },

  async getItem(itemId: string) {
    return prisma.item.findUnique({
      where: { id: itemId },
      include: { location: true },
    })
  },

  async getItemBySku(sku: string) {
    return prisma.item.findUnique({
      where: { sku },
      include: { location: true },
    })
  },

  async getItemEvents(itemId: string) {
    return prisma.inventoryEvent.findMany({
      where: { itemId },
      orderBy: { createdAt: 'desc' },
    })
  },
}
