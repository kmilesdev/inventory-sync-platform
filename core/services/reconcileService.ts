import { prisma } from '@/lib/db'

type DriftIssueType = 'QUANTITY_MISMATCH' | 'MISSING_LOCAL' | 'MISSING_EXTERNAL' | 'STATUS_MISMATCH'
type DriftReportStatus = 'PENDING' | 'PARTIAL' | 'RESOLVED' | 'IGNORED'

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

export interface DriftDetail {
  itemId?: string
  externalId?: string
  issueType: DriftIssueType
  description: string
  localStatus?: string
  externalQty?: number
  suggestedFix?: string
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

  async createDriftReport(
    orgId: string,
    source: string,
    stats: { matched: number; mismatched: number; missingLocal: number; missingExternal: number },
    details: DriftDetail[]
  ) {
    return prisma.driftReport.create({
      data: {
        orgId,
        source,
        matched: stats.matched,
        mismatched: stats.mismatched,
        missingLocal: stats.missingLocal,
        missingExternal: stats.missingExternal,
        items: {
          create: details.map(d => ({
            itemId: d.itemId,
            externalId: d.externalId,
            issueType: d.issueType,
            description: d.description,
            localStatus: d.localStatus,
            externalQty: d.externalQty,
            suggestedFix: d.suggestedFix,
          })),
        },
      },
      include: { items: true },
    })
  },

  async getDriftReports(orgId: string, status?: DriftReportStatus) {
    return prisma.driftReport.findMany({
      where: {
        orgId,
        ...(status ? { status } : {}),
      },
      include: {
        items: {
          include: { item: true },
        },
        resolver: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
  },

  async getDriftReport(reportId: string) {
    return prisma.driftReport.findUnique({
      where: { id: reportId },
      include: {
        items: {
          include: {
            item: true,
            event: true,
            resolver: { select: { name: true, email: true } },
          },
        },
        resolver: { select: { name: true, email: true } },
      },
    })
  },

  async approveDriftFix(
    driftItemId: string,
    userId: string,
    action: 'APPROVE' | 'REJECT'
  ): Promise<{ success: boolean; error?: string; eventId?: string }> {
    const driftItem = await prisma.driftItem.findUnique({
      where: { id: driftItemId },
      include: { item: true, report: true },
    })

    if (!driftItem) {
      return { success: false, error: 'Drift item not found' }
    }

    if (driftItem.status !== 'PENDING') {
      return { success: false, error: 'Drift item already processed' }
    }

    if (action === 'REJECT') {
      await prisma.driftItem.update({
        where: { id: driftItemId },
        data: {
          status: 'REJECTED',
          resolvedAt: new Date(),
          resolvedBy: userId,
        },
      })
      await this.updateReportStatus(driftItem.reportId)
      return { success: true }
    }

    if (!driftItem.itemId || !driftItem.item) {
      await prisma.driftItem.update({
        where: { id: driftItemId },
        data: {
          status: 'APPROVED',
          resolvedAt: new Date(),
          resolvedBy: userId,
        },
      })
      await this.updateReportStatus(driftItem.reportId)
      return { success: true }
    }

    const event = await prisma.$transaction(async (tx) => {
      const createdEvent = await tx.inventoryEvent.create({
        data: {
          type: 'ADJUSTED',
          itemId: driftItem.itemId!,
          locationId: driftItem.item!.locationId,
          source: 'drift-fix',
          idempotencyKey: `drift-fix:${driftItemId}`,
          metadata: {
            driftItemId,
            issueType: driftItem.issueType,
            description: driftItem.description,
            suggestedFix: driftItem.suggestedFix,
            approvedBy: userId,
          },
        },
      })

      if (driftItem.issueType === 'QUANTITY_MISMATCH' && driftItem.externalQty === 0) {
        await tx.item.update({
          where: { id: driftItem.itemId! },
          data: { status: 'SOLD' },
        })
      } else if (driftItem.issueType === 'QUANTITY_MISMATCH' && driftItem.externalQty === 1) {
        await tx.item.update({
          where: { id: driftItem.itemId! },
          data: { status: 'IN_STOCK' },
        })
      }

      await tx.driftItem.update({
        where: { id: driftItemId },
        data: {
          status: 'FIXED',
          resolvedAt: new Date(),
          resolvedBy: userId,
          eventId: createdEvent.id,
        },
      })

      return createdEvent
    })

    await this.updateReportStatus(driftItem.reportId)

    return { success: true, eventId: event.id }
  },

  async updateReportStatus(reportId: string) {
    const report = await prisma.driftReport.findUnique({
      where: { id: reportId },
      include: { items: true },
    })

    if (!report) return

    const pending = report.items.filter(i => i.status === 'PENDING').length
    const total = report.items.length

    let newStatus: DriftReportStatus = 'PENDING'
    if (pending === 0) {
      newStatus = 'RESOLVED'
    } else if (pending < total) {
      newStatus = 'PARTIAL'
    }

    await prisma.driftReport.update({
      where: { id: reportId },
      data: { status: newStatus },
    })
  },

  async ignoreReport(reportId: string, userId: string) {
    return prisma.driftReport.update({
      where: { id: reportId },
      data: {
        status: 'IGNORED',
        resolvedAt: new Date(),
        resolvedBy: userId,
      },
    })
  },
}
