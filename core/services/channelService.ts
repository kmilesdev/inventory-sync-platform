import { prisma } from '@/lib/db'
import { ChannelType, ListingStatus } from '@prisma/client'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'

export interface ChannelConfig {
  shopify?: {
    shopDomain: string
    accessToken: string
  }
  ebay?: {
    enabled: boolean
  }
  stockx?: {
    enabled: boolean
  }
  goat?: {
    enabled: boolean
  }
}

export async function getOrgChannels(orgId: string) {
  const enabled = await isFeatureEnabled(orgId, PREMIUM_FEATURES.MARKETPLACE_SYNDICATION)
  if (!enabled) return []

  return prisma.channel.findMany({
    where: { orgId },
    include: {
      _count: {
        select: { listings: true },
      },
    },
    orderBy: { type: 'asc' },
  })
}

export async function createChannel(
  orgId: string,
  name: string,
  type: ChannelType,
  config?: Record<string, unknown>
) {
  return prisma.channel.create({
    data: { orgId, name, type, config },
  })
}

export async function toggleChannel(channelId: string, enabled: boolean) {
  return prisma.channel.update({
    where: { id: channelId },
    data: { enabled },
  })
}

export async function getItemListings(itemId: string) {
  return prisma.itemListing.findMany({
    where: { itemId },
    include: { channel: true },
    orderBy: { channel: { type: 'asc' } },
  })
}

export async function createListing(
  itemId: string,
  channelId: string,
  price?: number
) {
  return prisma.itemListing.create({
    data: {
      itemId,
      channelId,
      listedPrice: price,
      status: 'PENDING',
    },
  })
}

export async function updateListingStatus(
  listingId: string,
  status: ListingStatus,
  externalId?: string,
  listingUrl?: string,
  error?: string
) {
  return prisma.itemListing.update({
    where: { id: listingId },
    data: {
      status,
      externalId,
      listingUrl,
      lastError: error || null,
      lastSyncAt: new Date(),
    },
  })
}

export async function markItemSoldAcrossChannels(
  itemId: string,
  soldOnChannel: string,
  source: string
): Promise<{ delistedChannels: string[] }> {
  const listings = await prisma.itemListing.findMany({
    where: { itemId, status: { in: ['ACTIVE', 'PENDING'] } },
    include: { channel: true },
  })

  const delistedChannels: string[] = []

  await prisma.$transaction(async (tx) => {
    await tx.item.update({
      where: { id: itemId },
      data: { status: 'SOLD' },
    })

    for (const listing of listings) {
      await tx.itemListing.update({
        where: { id: listing.id },
        data: { status: 'SOLD' },
      })

      if (listing.channel.type !== soldOnChannel) {
        delistedChannels.push(listing.channel.name)
      }
    }

    const item = await tx.item.findUnique({
      where: { id: itemId },
      select: { locationId: true },
    })

    if (item) {
      await tx.inventoryEvent.create({
        data: {
          type: 'SOLD',
          itemId,
          locationId: item.locationId,
          source,
          metadata: {
            soldOnChannel,
            delistedChannels,
            oneSaleLogic: true,
          },
        },
      })
    }
  })

  return { delistedChannels }
}

export async function syncChannelListing(
  listing: { id: string; itemId: string; channelId: string },
  channel: { type: ChannelType; config: unknown }
): Promise<{ success: boolean; error?: string }> {
  try {
    switch (channel.type) {
      case 'SHOPIFY':
        return { success: true }
      case 'EBAY':
        return { success: true }
      case 'STOCKX':
        return { success: true }
      case 'GOAT':
        return { success: true }
      default:
        return { success: true }
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

export async function runChannelReconciliation(orgId: string) {
  const activeListings = await prisma.itemListing.findMany({
    where: {
      status: 'ACTIVE',
      channel: { orgId },
      item: { status: 'SOLD' },
    },
    include: { channel: true, item: true },
  })

  const fixed: string[] = []

  for (const listing of activeListings) {
    await prisma.itemListing.update({
      where: { id: listing.id },
      data: { status: 'SOLD' },
    })
    fixed.push(listing.id)
  }

  return { fixed: fixed.length, listings: fixed }
}

export async function getChannelStats(orgId: string) {
  const channels = await prisma.channel.findMany({
    where: { orgId },
    include: {
      listings: {
        select: { status: true },
      },
    },
  })

  return channels.map(channel => {
    const statusCounts: Record<string, number> = {}
    for (const listing of channel.listings) {
      statusCounts[listing.status] = (statusCounts[listing.status] || 0) + 1
    }
    return {
      id: channel.id,
      name: channel.name,
      type: channel.type,
      enabled: channel.enabled,
      totalListings: channel.listings.length,
      statusCounts,
    }
  })
}
