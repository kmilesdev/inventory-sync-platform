import { prisma } from '@/lib/db'

export interface ExternalInventoryItem {
  externalProductId: string
  externalVariantId: string
  quantity: number
  locationExternalId: string
}

export interface ReconciliationResult {
  matched: number
  missingInExternal: string[]
  missingInInternal: ExternalInventoryItem[]
  quantityMismatches: Array<{
    sku: string
    internalCount: number
    externalCount: number
  }>
}

export const reconcileService = {
  async getInternalInventorySummary(locationId?: string) {
    const where = locationId ? { locationId } : {}

    const items = await prisma.item.groupBy({
      by: ['locationId', 'status'],
      where,
      _count: { id: true },
    })

    const itemDetails = await prisma.item.findMany({
      where: {
        ...where,
        status: { in: ['IN_STOCK', 'RESERVED'] },
      },
      select: {
        id: true,
        sku: true,
        externalProductId: true,
        externalVariantId: true,
        status: true,
        locationId: true,
      },
    })

    return {
      summary: items,
      items: itemDetails,
    }
  },

  async reconcileWithExternal(
    externalInventory: ExternalInventoryItem[],
    locationId: string
  ): Promise<ReconciliationResult> {
    const internalItems = await prisma.item.findMany({
      where: {
        locationId,
        status: { in: ['IN_STOCK', 'RESERVED'] },
        externalVariantId: { not: null },
      },
    })

    const internalByVariant = new Map<string, typeof internalItems>()
    for (const item of internalItems) {
      if (item.externalVariantId) {
        const existing = internalByVariant.get(item.externalVariantId) || []
        existing.push(item)
        internalByVariant.set(item.externalVariantId, existing)
      }
    }

    const externalByVariant = new Map<string, number>()
    for (const ext of externalInventory) {
      externalByVariant.set(ext.externalVariantId, ext.quantity)
    }

    const result: ReconciliationResult = {
      matched: 0,
      missingInExternal: [],
      missingInInternal: [],
      quantityMismatches: [],
    }

    for (const [variantId, items] of internalByVariant) {
      const externalQty = externalByVariant.get(variantId)

      if (externalQty === undefined) {
        result.missingInExternal.push(...items.map((i) => i.sku))
      } else if (externalQty !== items.length) {
        result.quantityMismatches.push({
          sku: items[0].sku,
          internalCount: items.length,
          externalCount: externalQty,
        })
      } else {
        result.matched++
      }
    }

    for (const ext of externalInventory) {
      if (!internalByVariant.has(ext.externalVariantId)) {
        result.missingInInternal.push(ext)
      }
    }

    return result
  },

  async getEventLedger(itemId: string) {
    return prisma.inventoryEvent.findMany({
      where: { itemId },
      orderBy: { createdAt: 'asc' },
    })
  },

  async getLocationEventLedger(locationId: string, since?: Date) {
    return prisma.inventoryEvent.findMany({
      where: {
        locationId,
        ...(since ? { createdAt: { gte: since } } : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: { item: true },
    })
  },

  async validateItemHistory(itemId: string): Promise<{ valid: boolean; errors: string[] }> {
    const events = await prisma.inventoryEvent.findMany({
      where: { itemId },
      orderBy: { createdAt: 'asc' },
    })

    const errors: string[] = []

    if (events.length === 0) {
      errors.push('No events found for item')
      return { valid: false, errors }
    }

    if (events[0].type !== 'CREATED') {
      errors.push('First event should be CREATED')
    }

    let soldCount = 0
    for (const event of events) {
      if (event.type === 'SOLD') soldCount++
    }

    if (soldCount > 1) {
      errors.push('Item has been sold multiple times')
    }

    return {
      valid: errors.length === 0,
      errors,
    }
  },
}
