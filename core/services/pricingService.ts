import { prisma } from '@/lib/db'
import { Decimal } from '@prisma/client/runtime/library'
import { isFeatureEnabled, getFeatureConfig, PREMIUM_FEATURES, PricingConfig, DEFAULT_PRICING_CONFIG } from '@/lib/featureFlags'

export interface PricingSuggestion {
  suggestedLow: number
  suggestedHigh: number
  confidence: number
  explanation: string
  basedOnCount: number
  avgDaysToSell: number | null
  comparables: Array<{
    title: string
    price: number
    daysToSell: number
    soldAt: Date
  }>
}

export interface BulkRepricingItem {
  itemId: string
  sku: string
  title: string
  currentPrice: number
  suggestedLow: number
  suggestedHigh: number
  changePercent: number
  confidence: number
  reason: string
}

async function getComparableSales(
  orgId: string,
  category: string | null,
  condition: string | null,
  size: string | null,
  lookbackDays: number
): Promise<Array<{
  id: string
  title: string
  price: Decimal
  createdAt: Date
  soldAt: Date
  daysToSell: number
}>> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - lookbackDays)

  const soldItems = await prisma.item.findMany({
    where: {
      status: 'SOLD',
      location: { orgId },
      ...(category && { category }),
      ...(condition && { condition }),
      ...(size && { size }),
      updatedAt: { gte: cutoffDate },
    },
    select: {
      id: true,
      title: true,
      price: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  })

  return soldItems.map(item => ({
    id: item.id,
    title: item.title,
    price: item.price,
    createdAt: item.createdAt,
    soldAt: item.updatedAt,
    daysToSell: Math.ceil((item.updatedAt.getTime() - item.createdAt.getTime()) / (1000 * 60 * 60 * 24)),
  }))
}

function calculatePercentiles(prices: number[]): { p25: number; p50: number; p75: number } {
  const sorted = [...prices].sort((a, b) => a - b)
  const n = sorted.length
  
  const p25 = sorted[Math.floor(n * 0.25)] || sorted[0]
  const p50 = sorted[Math.floor(n * 0.5)] || sorted[0]
  const p75 = sorted[Math.floor(n * 0.75)] || sorted[0]
  
  return { p25, p50, p75 }
}

function calculateConfidence(count: number, priceSpread: number): number {
  let confidence = 0.5
  
  if (count >= 20) confidence += 0.3
  else if (count >= 10) confidence += 0.2
  else if (count >= 5) confidence += 0.1
  
  if (priceSpread < 0.2) confidence += 0.2
  else if (priceSpread < 0.4) confidence += 0.1
  
  return Math.min(0.99, Math.max(0.1, confidence))
}

export async function generatePricingSuggestion(
  orgId: string,
  itemId: string
): Promise<PricingSuggestion | null> {
  const enabled = await isFeatureEnabled(orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE)
  if (!enabled) {
    return null
  }

  const { config } = await getFeatureConfig<PricingConfig>(orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE)
  const pricingConfig = { ...DEFAULT_PRICING_CONFIG, ...config }

  const item = await prisma.item.findUnique({
    where: { id: itemId },
    include: { location: true },
  })

  if (!item) return null

  const comparables = await getComparableSales(
    orgId,
    item.category,
    item.condition,
    item.size,
    pricingConfig.lookbackDays
  )

  if (comparables.length === 0) {
    return {
      suggestedLow: Number(item.price) * 0.9,
      suggestedHigh: Number(item.price) * 1.1,
      confidence: 0.1,
      explanation: 'No comparable sales found. Suggestion based on current price.',
      basedOnCount: 0,
      avgDaysToSell: null,
      comparables: [],
    }
  }

  const prices = comparables.map(c => Number(c.price))
  const daysToSell = comparables.map(c => c.daysToSell)
  
  const { p25, p50, p75 } = calculatePercentiles(prices)
  const avgDays = Math.round(daysToSell.reduce((a, b) => a + b, 0) / daysToSell.length)
  
  const priceSpread = (p75 - p25) / p50
  const confidence = calculateConfidence(comparables.length, priceSpread)

  const recencyWeight = 0.7
  const recentPrices = comparables.slice(0, Math.ceil(comparables.length * 0.3)).map(c => Number(c.price))
  const recentMedian = recentPrices.length > 0 
    ? recentPrices.sort((a, b) => a - b)[Math.floor(recentPrices.length / 2)]
    : p50

  const suggestedMid = p50 * (1 - recencyWeight) + recentMedian * recencyWeight

  return {
    suggestedLow: Math.round(suggestedMid * 0.9 * 100) / 100,
    suggestedHigh: Math.round(suggestedMid * 1.1 * 100) / 100,
    confidence: Math.round(confidence * 100) / 100,
    explanation: `Based on ${comparables.length} similar items sold in the last ${pricingConfig.lookbackDays} days. Average time to sell: ${avgDays} days. Price range: $${p25.toFixed(2)} - $${p75.toFixed(2)}.`,
    basedOnCount: comparables.length,
    avgDaysToSell: avgDays,
    comparables: comparables.slice(0, 5).map(c => ({
      title: c.title,
      price: Number(c.price),
      daysToSell: c.daysToSell,
      soldAt: c.soldAt,
    })),
  }
}

export async function savePricingSuggestion(
  itemId: string,
  suggestion: PricingSuggestion
) {
  return prisma.priceSuggestion.create({
    data: {
      itemId,
      suggestedLow: suggestion.suggestedLow,
      suggestedHigh: suggestion.suggestedHigh,
      confidence: suggestion.confidence,
      explanation: suggestion.explanation,
      basedOnCount: suggestion.basedOnCount,
      avgDaysToSell: suggestion.avgDaysToSell,
    },
  })
}

export async function requestPriceChange(
  itemId: string,
  newPrice: number,
  requestedBy: string,
  reason?: string
): Promise<{ requiresApproval: boolean; changeId: string }> {
  const item = await prisma.item.findUnique({
    where: { id: itemId },
    include: { location: true },
  })

  if (!item) throw new Error('Item not found')

  const oldPrice = Number(item.price)
  const changePercent = Math.abs((newPrice - oldPrice) / oldPrice) * 100

  const { config } = await getFeatureConfig<PricingConfig>(
    item.location.orgId,
    PREMIUM_FEATURES.PRICING_INTELLIGENCE
  )
  const threshold = config?.approvalThresholdPercent ?? DEFAULT_PRICING_CONFIG.approvalThresholdPercent

  const requiresApproval = changePercent > threshold

  const priceChange = await prisma.priceChange.create({
    data: {
      itemId,
      oldPrice,
      newPrice,
      changePercent,
      reason,
      requestedBy,
      status: requiresApproval ? 'PENDING' : 'AUTO_APPROVED',
      resolvedAt: requiresApproval ? null : new Date(),
    },
  })

  if (!requiresApproval) {
    await prisma.item.update({
      where: { id: itemId },
      data: { price: newPrice },
    })

    await prisma.inventoryEvent.create({
      data: {
        type: 'UPDATED',
        itemId,
        locationId: item.locationId,
        source: 'pricing_service',
        metadata: {
          action: 'price_change',
          oldPrice,
          newPrice,
          changePercent,
          autoApproved: true,
        },
      },
    })
  }

  return { requiresApproval, changeId: priceChange.id }
}

export async function approvePriceChange(changeId: string, approvedBy: string) {
  const change = await prisma.priceChange.findUnique({
    where: { id: changeId },
    include: { item: true },
  })

  if (!change) throw new Error('Price change not found')
  if (change.status !== 'PENDING') throw new Error('Price change already resolved')

  await prisma.$transaction([
    prisma.priceChange.update({
      where: { id: changeId },
      data: {
        status: 'APPROVED',
        approvedBy,
        resolvedAt: new Date(),
      },
    }),
    prisma.item.update({
      where: { id: change.itemId },
      data: { price: change.newPrice },
    }),
    prisma.inventoryEvent.create({
      data: {
        type: 'UPDATED',
        itemId: change.itemId,
        locationId: change.item.locationId,
        source: 'pricing_service',
        metadata: {
          action: 'price_change',
          oldPrice: Number(change.oldPrice),
          newPrice: Number(change.newPrice),
          changePercent: Number(change.changePercent),
          approvedBy,
        },
      },
    }),
  ])

  return { success: true }
}

export async function rejectPriceChange(changeId: string, rejectedBy: string) {
  await prisma.priceChange.update({
    where: { id: changeId },
    data: {
      status: 'REJECTED',
      approvedBy: rejectedBy,
      resolvedAt: new Date(),
    },
  })

  return { success: true }
}

export async function getPendingPriceChanges(orgId: string) {
  return prisma.priceChange.findMany({
    where: {
      status: 'PENDING',
      item: { location: { orgId } },
    },
    include: {
      item: { select: { id: true, sku: true, title: true, category: true } },
      requester: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function getBulkRepricingSuggestions(
  orgId: string,
  filters?: { locationId?: string; category?: string }
): Promise<BulkRepricingItem[]> {
  const enabled = await isFeatureEnabled(orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE)
  if (!enabled) return []

  const where: Record<string, unknown> = {
    status: 'IN_STOCK',
    location: { orgId },
  }
  
  if (filters?.locationId) where.locationId = filters.locationId
  if (filters?.category) where.category = filters.category

  const items = await prisma.item.findMany({
    where,
    take: 50,
    orderBy: { createdAt: 'asc' },
  })

  const suggestions: BulkRepricingItem[] = []

  for (const item of items) {
    const suggestion = await generatePricingSuggestion(orgId, item.id)
    if (!suggestion || suggestion.basedOnCount < 3) continue

    const currentPrice = Number(item.price)
    const suggestedMid = (suggestion.suggestedLow + suggestion.suggestedHigh) / 2
    const changePercent = ((suggestedMid - currentPrice) / currentPrice) * 100

    if (Math.abs(changePercent) > 5) {
      suggestions.push({
        itemId: item.id,
        sku: item.sku,
        title: item.title,
        currentPrice,
        suggestedLow: suggestion.suggestedLow,
        suggestedHigh: suggestion.suggestedHigh,
        changePercent: Math.round(changePercent * 10) / 10,
        confidence: suggestion.confidence,
        reason: suggestion.explanation,
      })
    }
  }

  return suggestions.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
}
