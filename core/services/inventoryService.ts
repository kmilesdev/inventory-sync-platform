import { prisma } from '@/lib/db'
import { ItemStatus, InventoryEventType } from '@prisma/client'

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
  },

  async markSold(itemId: string, source?: string, metadata?: Record<string, unknown>) {
    return prisma.$transaction(async (tx) => {
      const item = await tx.item.update({
        where: { id: itemId },
        data: { status: ItemStatus.SOLD },
      })

      await tx.hold.deleteMany({
        where: { itemId },
      })

      await tx.inventoryEvent.create({
        data: {
          type: InventoryEventType.SOLD,
          itemId: item.id,
          locationId: item.locationId,
          source: source || 'system',
          metadata: metadata || {},
        },
      })

      return item
    })
  },

  async markReturned(itemId: string, locationId: string, source?: string, metadata?: Record<string, unknown>) {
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
  },

  async transferItem(itemId: string, toLocationId: string, source?: string) {
    return prisma.$transaction(async (tx) => {
      const item = await tx.item.findUniqueOrThrow({
        where: { id: itemId },
      })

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
          source: source || 'system',
          metadata: { transferId: transfer.id, toLocationId },
        },
      })

      return transfer
    })
  },

  async receiveTransfer(transferId: string, source?: string) {
    return prisma.$transaction(async (tx) => {
      const transfer = await tx.transfer.update({
        where: { id: transferId },
        data: {
          status: 'RECEIVED',
          receivedAt: new Date(),
        },
      })

      const item = await tx.item.update({
        where: { id: transfer.itemId },
        data: {
          status: ItemStatus.IN_STOCK,
          locationId: transfer.toLocationId,
        },
      })

      await tx.inventoryEvent.create({
        data: {
          type: InventoryEventType.TRANSFERRED_IN,
          itemId: item.id,
          locationId: transfer.toLocationId,
          source: source || 'system',
          metadata: { transferId: transfer.id, fromLocationId: transfer.fromLocationId },
        },
      })

      return { transfer, item }
    })
  },

  async adjustItem(itemId: string, newStatus: ItemStatus, reason: string, source?: string) {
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
          source: source || 'system',
          metadata: {
            reason,
            previousStatus: oldItem.status,
            newStatus,
          },
        },
      })

      return item
    })
  },

  async setLocation(itemId: string, locationId: string, source?: string) {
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
