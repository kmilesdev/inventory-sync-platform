import { NextRequest, NextResponse } from 'next/server'
import { verifyAndParseWebhook, checkIdempotency, markEventProcessed } from '@/lib/shopify-webhook'
import { prisma } from '@/lib/db'

interface ShopifyInventoryLevel {
  inventory_item_id: number
  location_id: number
  available: number
  updated_at: string
}

export async function POST(request: NextRequest) {
  const result = await verifyAndParseWebhook(request, 'inventory_levels/update')
  
  if (!result.valid) {
    return result.error
  }

  const { body, eventId, orgId } = result
  const inventoryLevel = body as ShopifyInventoryLevel

  if (!orgId) {
    return NextResponse.json({ error: 'No org found for Shopify webhook' }, { status: 400 })
  }

  const idempotencyCheck = await checkIdempotency(eventId, 'inventory_levels/update', orgId)
  if (idempotencyCheck.isDuplicate) {
    return NextResponse.json({
      success: true,
      message: 'Webhook already processed',
      duplicate: true,
    })
  }

  const externalInventoryItemId = inventoryLevel.inventory_item_id.toString()
  const shopifyLocationId = inventoryLevel.location_id.toString()

  const item = await prisma.item.findFirst({
    where: {
      externalInventoryItemId,
    },
  })

  if (!item) {
    await markEventProcessed(eventId, 'inventory_levels/update', orgId, {
      inventoryItemId: inventoryLevel.inventory_item_id,
      locationId: inventoryLevel.location_id,
      available: inventoryLevel.available,
      skipped: true,
      reason: 'No matching item found',
    })

    return NextResponse.json({
      success: true,
      message: 'No matching item found for inventory_item_id',
      inventoryItemId: inventoryLevel.inventory_item_id,
      skipped: true,
    })
  }

  const location = await prisma.location.findFirst({
    where: {
      externalSystem: 'shopify',
      externalId: shopifyLocationId,
    },
  })

  let newStatus: 'IN_STOCK' | 'SOLD' | null = null
  let locationChanged = false

  if (inventoryLevel.available === 1) {
    if (item.status === 'SOLD') {
      newStatus = 'IN_STOCK'
    }

    if (location && item.locationId !== location.id && item.status !== 'IN_TRANSIT') {
      locationChanged = true
    }
  } else if (inventoryLevel.available === 0) {
    if (item.status === 'IN_STOCK' || item.status === 'RESERVED') {
      newStatus = 'SOLD'
    }
  }

  if (!newStatus && !locationChanged) {
    await markEventProcessed(eventId, 'inventory_levels/update', orgId, {
      inventoryItemId: inventoryLevel.inventory_item_id,
      locationId: inventoryLevel.location_id,
      available: inventoryLevel.available,
      itemId: item.id,
      noChangesNeeded: true,
    })

    return NextResponse.json({
      success: true,
      message: 'No changes needed for item',
      itemId: item.id,
      sku: item.sku,
      currentStatus: item.status,
    })
  }

  try {
    await prisma.$transaction(async (tx) => {
      const idempotencyKey = `webhook:inventory_levels/update:${eventId}:${item.id}`
      
      const existingEvent = await tx.inventoryEvent.findUnique({
        where: { idempotencyKey },
      })
      
      if (existingEvent) {
        return
      }

      const eventType = newStatus === 'SOLD' ? 'SOLD' : 
                       newStatus === 'IN_STOCK' ? 'RETURNED' : 
                       'ADJUSTED'

      await tx.inventoryEvent.create({
        data: {
          type: eventType,
          itemId: item.id,
          locationId: location?.id || item.locationId,
          source: 'shopify-webhook',
          idempotencyKey,
          metadata: {
            inventoryItemId: inventoryLevel.inventory_item_id,
            shopifyLocationId: inventoryLevel.location_id,
            available: inventoryLevel.available,
            previousStatus: item.status,
            newStatus: newStatus || item.status,
            locationChanged,
            webhookEventId: eventId,
          },
        },
      })

      const updateData: { status?: 'IN_STOCK' | 'SOLD'; locationId?: string } = {}
      
      if (newStatus) {
        updateData.status = newStatus
      }
      if (locationChanged && location) {
        updateData.locationId = location.id
      }

      await tx.item.update({
        where: { id: item.id },
        data: updateData,
      })

      if (newStatus === 'SOLD') {
        await tx.hold.deleteMany({
          where: { itemId: item.id },
        })
      }
    })
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      return NextResponse.json({
        success: true,
        message: 'Event already processed (idempotent)',
        itemId: item.id,
        duplicate: true,
      })
    }
    throw error
  }

  await markEventProcessed(eventId, 'inventory_levels/update', orgId, {
    inventoryItemId: inventoryLevel.inventory_item_id,
    locationId: inventoryLevel.location_id,
    available: inventoryLevel.available,
    itemId: item.id,
    updated: true,
  })

  return NextResponse.json({
    success: true,
    message: 'Item updated successfully',
    itemId: item.id,
    sku: item.sku,
    previousStatus: item.status,
    newStatus: newStatus || item.status,
    locationChanged,
  })
}
