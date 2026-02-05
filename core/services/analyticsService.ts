import { prisma } from '@/lib/db'
import { Prisma } from '@prisma/client'

export interface AnalyticsFilters {
  startDate?: Date
  endDate?: Date
  locationId?: string
  category?: string
  userId?: string
}

export interface SellThroughMetric {
  locationId: string
  locationName: string
  category: string
  totalItems: number
  soldItems: number
  sellThroughRate: number
}

export interface DaysToSellMetric {
  category: string
  avgDays: number
  minDays: number
  maxDays: number
  itemCount: number
}

export interface MarginMetric {
  category: string
  totalRevenue: number
  totalCost: number
  totalMargin: number
  avgMarginPercent: number
  itemCount: number
}

export interface ShrinkIndicator {
  type: 'adjustment' | 'missing_transfer' | 'unusual_refund'
  count: number
  estimatedLoss: number
  details: Array<{
    itemId: string
    sku: string
    amount: number
    date: Date
    reason?: string
  }>
}

export interface DoubleSellPrevented {
  count: number
  savedRevenue: number
  events: Array<{
    itemId: string
    sku: string
    price: number
    date: Date
    channel?: string
  }>
}

export interface ExecutiveAnalytics {
  sellThrough: SellThroughMetric[]
  daysToSell: DaysToSellMetric[]
  margins: MarginMetric[]
  shrinkIndicators: ShrinkIndicator[]
  doubleSellPrevented: DoubleSellPrevented
  summary: {
    totalItems: number
    totalSold: number
    totalRevenue: number
    totalMargin: number
    avgSellThrough: number
    avgDaysToSell: number
  }
}

function buildDateFilter(filters: AnalyticsFilters): Prisma.ItemWhereInput {
  const where: Prisma.ItemWhereInput = {}
  
  if (filters.startDate || filters.endDate) {
    where.createdAt = {}
    if (filters.startDate) {
      where.createdAt.gte = filters.startDate
    }
    if (filters.endDate) {
      where.createdAt.lte = filters.endDate
    }
  }
  
  if (filters.locationId) {
    where.locationId = filters.locationId
  }
  
  if (filters.category) {
    where.category = filters.category
  }
  
  return where
}

export async function getSellThroughMetrics(filters: AnalyticsFilters): Promise<SellThroughMetric[]> {
  const where = buildDateFilter(filters)
  
  const items = await prisma.item.findMany({
    where,
    include: { location: true },
  })

  const grouped = new Map<string, { 
    locationId: string
    locationName: string
    category: string
    total: number
    sold: number 
  }>()

  for (const item of items) {
    const key = `${item.locationId}|${item.category || 'Uncategorized'}`
    const current = grouped.get(key) || { 
      locationId: item.locationId,
      locationName: item.location.name,
      category: item.category || 'Uncategorized',
      total: 0, 
      sold: 0 
    }
    current.total++
    if (item.status === 'SOLD') current.sold++
    grouped.set(key, current)
  }

  const results: SellThroughMetric[] = []
  grouped.forEach((data) => {
    results.push({
      locationId: data.locationId,
      locationName: data.locationName,
      category: data.category,
      totalItems: data.total,
      soldItems: data.sold,
      sellThroughRate: data.total > 0 ? Math.round((data.sold / data.total) * 1000) / 10 : 0,
    })
  })

  return results.sort((a, b) => b.sellThroughRate - a.sellThroughRate)
}

export async function getDaysToSellMetrics(filters: AnalyticsFilters): Promise<DaysToSellMetric[]> {
  const where = buildDateFilter(filters)
  where.status = 'SOLD'

  const soldItems = await prisma.item.findMany({
    where,
    include: {
      events: {
        where: { type: { in: ['CREATED', 'SOLD'] } },
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  const categoryDays = new Map<string, number[]>()

  for (const item of soldItems) {
    const createdEvent = item.events.find(e => e.type === 'CREATED')
    const soldEvent = item.events.find(e => e.type === 'SOLD')

    if (createdEvent && soldEvent) {
      const days = Math.max(1, Math.ceil(
        (soldEvent.createdAt.getTime() - createdEvent.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      ))
      const category = item.category || 'Uncategorized'
      const current = categoryDays.get(category) || []
      current.push(days)
      categoryDays.set(category, current)
    }
  }

  const results: DaysToSellMetric[] = []
  categoryDays.forEach((days, category) => {
    const sorted = [...days].sort((a, b) => a - b)
    const avg = days.reduce((a, b) => a + b, 0) / days.length
    results.push({
      category,
      avgDays: Math.round(avg * 10) / 10,
      minDays: sorted[0] || 0,
      maxDays: sorted[sorted.length - 1] || 0,
      itemCount: days.length,
    })
  })

  return results.sort((a, b) => a.avgDays - b.avgDays)
}

export async function getMarginMetrics(filters: AnalyticsFilters): Promise<MarginMetric[]> {
  const where = buildDateFilter(filters)
  where.status = 'SOLD'

  const soldItems = await prisma.item.findMany({
    where,
    select: {
      category: true,
      price: true,
      cost: true,
      payoutType: true,
      consignmentSplit: true,
    },
  })

  const categoryMargins = new Map<string, { 
    revenue: number
    cost: number
    count: number 
  }>()

  for (const item of soldItems) {
    const category = item.category || 'Uncategorized'
    const current = categoryMargins.get(category) || { revenue: 0, cost: 0, count: 0 }
    
    const price = Number(item.price) || 0
    let effectiveCost = Number(item.cost) || 0
    
    if (item.payoutType === 'CONSIGNMENT' && item.consignmentSplit) {
      effectiveCost = price * (Number(item.consignmentSplit) / 100)
    }
    
    current.revenue += price
    current.cost += effectiveCost
    current.count++
    categoryMargins.set(category, current)
  }

  const results: MarginMetric[] = []
  categoryMargins.forEach((data, category) => {
    const margin = data.revenue - data.cost
    results.push({
      category,
      totalRevenue: Math.round(data.revenue * 100) / 100,
      totalCost: Math.round(data.cost * 100) / 100,
      totalMargin: Math.round(margin * 100) / 100,
      avgMarginPercent: data.revenue > 0 ? Math.round((margin / data.revenue) * 1000) / 10 : 0,
      itemCount: data.count,
    })
  })

  return results.sort((a, b) => b.totalMargin - a.totalMargin)
}

export async function getShrinkIndicators(filters: AnalyticsFilters): Promise<ShrinkIndicator[]> {
  const indicators: ShrinkIndicator[] = []
  
  const eventWhere: Prisma.InventoryEventWhereInput = {}
  if (filters.startDate || filters.endDate) {
    eventWhere.createdAt = {}
    if (filters.startDate) eventWhere.createdAt.gte = filters.startDate
    if (filters.endDate) eventWhere.createdAt.lte = filters.endDate
  }
  if (filters.locationId) {
    eventWhere.locationId = filters.locationId
  }
  
  const adjustmentWhere: Prisma.InventoryEventWhereInput = {
    ...eventWhere,
    type: 'ADJUSTED',
  }
  if (filters.category) {
    adjustmentWhere.item = { category: filters.category }
  }
  
  const adjustments = await prisma.inventoryEvent.findMany({
    where: adjustmentWhere,
    include: { item: true },
    orderBy: { createdAt: 'desc' },
  })
  
  let adjustmentLoss = 0
  const adjustmentDetails = adjustments.map(e => {
    const metadata = e.metadata as Record<string, unknown> | null
    const amount = Number(e.item.price) || 0
    if (metadata?.adjustmentType === 'decrease' || metadata?.reason?.toString().includes('missing')) {
      adjustmentLoss += amount
    }
    return {
      itemId: e.itemId,
      sku: e.item.sku,
      amount,
      date: e.createdAt,
      reason: metadata?.reason?.toString() || 'Unknown',
    }
  })
  
  indicators.push({
    type: 'adjustment',
    count: adjustments.length,
    estimatedLoss: Math.round(adjustmentLoss * 100) / 100,
    details: adjustmentDetails.slice(0, 10),
  })
  
  const transferWhere: Prisma.TransferWhereInput = {
    status: 'IN_TRANSIT',
    createdAt: {
      lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    },
  }
  if (filters.locationId) {
    transferWhere.OR = [
      { fromLocationId: filters.locationId },
      { toLocationId: filters.locationId },
    ]
  }
  if (filters.category) {
    transferWhere.item = { category: filters.category }
  }
  
  const staleTransfers = await prisma.transfer.findMany({
    where: transferWhere,
    include: { item: true },
  })
  
  let missingTransferLoss = 0
  const missingDetails = staleTransfers.map(t => {
    const amount = Number(t.item.price) || 0
    missingTransferLoss += amount
    return {
      itemId: t.itemId,
      sku: t.item.sku,
      amount,
      date: t.createdAt,
      reason: 'In transit > 7 days',
    }
  })
  
  indicators.push({
    type: 'missing_transfer',
    count: staleTransfers.length,
    estimatedLoss: Math.round(missingTransferLoss * 100) / 100,
    details: missingDetails.slice(0, 10),
  })
  
  const returnWhere: Prisma.InventoryEventWhereInput = {
    ...eventWhere,
    type: 'RETURNED',
  }
  if (filters.category) {
    returnWhere.item = { category: filters.category }
  }
  
  const returnEvents = await prisma.inventoryEvent.findMany({
    where: returnWhere,
    include: { item: true },
    orderBy: { createdAt: 'desc' },
  })
  
  const unusualRefunds = returnEvents.filter(e => {
    const metadata = e.metadata as Record<string, unknown> | null
    const reason = metadata?.reason?.toString() || ''
    return reason.includes('authenticity') || reason.includes('defective')
  })
  
  let refundLoss = 0
  const refundDetails = unusualRefunds.map(e => {
    const amount = Number(e.item.price) || 0
    refundLoss += amount
    const metadata = e.metadata as Record<string, unknown> | null
    return {
      itemId: e.itemId,
      sku: e.item.sku,
      amount,
      date: e.createdAt,
      reason: metadata?.reason?.toString() || 'Unknown',
    }
  })
  
  indicators.push({
    type: 'unusual_refund',
    count: unusualRefunds.length,
    estimatedLoss: Math.round(refundLoss * 100) / 100,
    details: refundDetails.slice(0, 10),
  })
  
  return indicators
}

export async function getDoubleSellPrevented(filters: AnalyticsFilters): Promise<DoubleSellPrevented> {
  const eventWhere: Prisma.InventoryEventWhereInput = {
    OR: [
      {
        metadata: {
          path: ['action'],
          equals: 'double_sell_prevented',
        },
      },
      {
        metadata: {
          path: ['holdConflict'],
          equals: true,
        },
      },
    ],
  }
  
  if (filters.startDate || filters.endDate) {
    eventWhere.createdAt = {}
    if (filters.startDate) eventWhere.createdAt.gte = filters.startDate
    if (filters.endDate) eventWhere.createdAt.lte = filters.endDate
  }
  if (filters.locationId) {
    eventWhere.locationId = filters.locationId
  }
  if (filters.category) {
    eventWhere.item = { category: filters.category }
  }
  
  const events = await prisma.inventoryEvent.findMany({
    where: eventWhere,
    include: { item: true },
    orderBy: { createdAt: 'desc' },
  })
  
  let savedRevenue = 0
  const eventDetails = events.map(e => {
    const price = Number(e.item.price) || 0
    savedRevenue += price
    const metadata = e.metadata as Record<string, unknown> | null
    return {
      itemId: e.itemId,
      sku: e.item.sku,
      price,
      date: e.createdAt,
      channel: metadata?.channel?.toString(),
    }
  })
  
  return {
    count: events.length,
    savedRevenue: Math.round(savedRevenue * 100) / 100,
    events: eventDetails.slice(0, 20),
  }
}

export async function getExecutiveAnalytics(filters: AnalyticsFilters): Promise<ExecutiveAnalytics> {
  const [sellThrough, daysToSell, margins, shrinkIndicators, doubleSellPrevented] = await Promise.all([
    getSellThroughMetrics(filters),
    getDaysToSellMetrics(filters),
    getMarginMetrics(filters),
    getShrinkIndicators(filters),
    getDoubleSellPrevented(filters),
  ])
  
  const totalItems = sellThrough.reduce((sum, s) => sum + s.totalItems, 0)
  const totalSold = sellThrough.reduce((sum, s) => sum + s.soldItems, 0)
  const totalRevenue = margins.reduce((sum, m) => sum + m.totalRevenue, 0)
  const totalMargin = margins.reduce((sum, m) => sum + m.totalMargin, 0)
  const avgSellThrough = totalItems > 0 ? Math.round((totalSold / totalItems) * 1000) / 10 : 0
  
  const totalDaysItems = daysToSell.reduce((sum, d) => sum + d.itemCount, 0)
  const weightedDays = daysToSell.reduce((sum, d) => sum + (d.avgDays * d.itemCount), 0)
  const avgDaysToSell = totalDaysItems > 0 ? Math.round((weightedDays / totalDaysItems) * 10) / 10 : 0
  
  return {
    sellThrough,
    daysToSell,
    margins,
    shrinkIndicators,
    doubleSellPrevented,
    summary: {
      totalItems,
      totalSold,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalMargin: Math.round(totalMargin * 100) / 100,
      avgSellThrough,
      avgDaysToSell,
    },
  }
}

export function analyticsToCSV(analytics: ExecutiveAnalytics): string {
  const lines: string[] = []
  
  lines.push('Executive Analytics Report')
  lines.push(`Generated: ${new Date().toISOString()}`)
  lines.push('')
  
  lines.push('SUMMARY')
  lines.push('Metric,Value')
  lines.push(`Total Items,${analytics.summary.totalItems}`)
  lines.push(`Total Sold,${analytics.summary.totalSold}`)
  lines.push(`Total Revenue,$${analytics.summary.totalRevenue.toFixed(2)}`)
  lines.push(`Total Margin,$${analytics.summary.totalMargin.toFixed(2)}`)
  lines.push(`Avg Sell-Through,${analytics.summary.avgSellThrough}%`)
  lines.push(`Avg Days to Sell,${analytics.summary.avgDaysToSell}`)
  lines.push('')
  
  lines.push('SELL-THROUGH BY LOCATION & CATEGORY')
  lines.push('Location,Category,Total Items,Sold Items,Sell-Through Rate')
  for (const row of analytics.sellThrough) {
    lines.push(`"${row.locationName}","${row.category}",${row.totalItems},${row.soldItems},${row.sellThroughRate}%`)
  }
  lines.push('')
  
  lines.push('DAYS TO SELL BY CATEGORY')
  lines.push('Category,Avg Days,Min Days,Max Days,Item Count')
  for (const row of analytics.daysToSell) {
    lines.push(`"${row.category}",${row.avgDays},${row.minDays},${row.maxDays},${row.itemCount}`)
  }
  lines.push('')
  
  lines.push('MARGIN BY CATEGORY')
  lines.push('Category,Total Revenue,Total Cost,Total Margin,Margin %,Item Count')
  for (const row of analytics.margins) {
    lines.push(`"${row.category}",$${row.totalRevenue.toFixed(2)},$${row.totalCost.toFixed(2)},$${row.totalMargin.toFixed(2)},${row.avgMarginPercent}%,${row.itemCount}`)
  }
  lines.push('')
  
  lines.push('SHRINK INDICATORS')
  lines.push('Type,Count,Estimated Loss')
  for (const indicator of analytics.shrinkIndicators) {
    lines.push(`"${indicator.type}",${indicator.count},$${indicator.estimatedLoss.toFixed(2)}`)
  }
  lines.push('')
  
  lines.push('DOUBLE-SELL PREVENTION')
  lines.push(`Prevented Count,${analytics.doubleSellPrevented.count}`)
  lines.push(`Saved Revenue,$${analytics.doubleSellPrevented.savedRevenue.toFixed(2)}`)
  
  return lines.join('\n')
}
