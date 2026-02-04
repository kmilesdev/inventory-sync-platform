import { NextRequest, NextResponse } from 'next/server'
import { verifyAndParseWebhook, checkIdempotency, markEventProcessed } from '@/lib/shopify-webhook'
import { prisma } from '@/lib/db'

interface ShopifyLineItem {
  id: number
  variant_id: number | null
  product_id: number | null
  quantity: number
  sku: string | null
  title: string
}

interface ShopifyOrder {
  id: number
  order_number: number
  line_items: ShopifyLineItem[]
}

export async function POST(request: NextRequest) {
  const result = await verifyAndParseWebhook(request, 'orders/create')
  
  if (!result.valid) {
    return result.error
  }

  const { body, eventId, orgId } = result
  const order = body as ShopifyOrder

  if (!orgId) {
    return NextResponse.json({ error: 'No org found for Shopify webhook' }, { status: 400 })
  }

  const idempotencyCheck = await checkIdempotency(eventId, 'orders/create', orgId)
  if (idempotencyCheck.isDuplicate) {
    return NextResponse.json({
      success: true,
      message: 'Webhook already processed',
      duplicate: true,
    })
  }

  const processedItems: Array<{ itemId: string; sku: string; variantId: string }> = []
  const errors: string[] = []

  for (const lineItem of order.line_items) {
    if (!lineItem.variant_id) continue

    const externalVariantId = lineItem.variant_id.toString()
    const externalProductId = lineItem.product_id?.toString()

    const item = await prisma.item.findFirst({
      where: {
        OR: [
          { externalVariantId },
          ...(externalProductId ? [{ externalProductId }] : []),
        ],
      },
    })

    if (!item) {
      continue
    }

    if (item.status === 'SOLD') {
      continue
    }

    try {
      await prisma.$transaction(async (tx) => {
        const idempotencyKey = `webhook:orders/create:${eventId}:${item.id}`
        
        const existingEvent = await tx.inventoryEvent.findUnique({
          where: { idempotencyKey },
        })
        
        if (existingEvent) {
          return
        }

        await tx.inventoryEvent.create({
          data: {
            type: 'SOLD',
            itemId: item.id,
            locationId: item.locationId,
            source: 'shopify-webhook',
            idempotencyKey,
            metadata: {
              orderId: order.id,
              orderNumber: order.order_number,
              lineItemId: lineItem.id,
              variantId: lineItem.variant_id,
              webhookEventId: eventId,
            },
          },
        })

        await tx.item.update({
          where: { id: item.id },
          data: { status: 'SOLD' },
        })

        await tx.hold.deleteMany({
          where: { itemId: item.id },
        })
      })

      processedItems.push({
        itemId: item.id,
        sku: item.sku,
        variantId: externalVariantId,
      })
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        continue
      }
      errors.push(`Failed to process item ${item.sku}: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  await markEventProcessed(eventId, 'orders/create', orgId, {
    orderId: order.id,
    orderNumber: order.order_number,
    processedCount: processedItems.length,
  })

  return NextResponse.json({
    success: true,
    message: `Processed ${processedItems.length} items as SOLD`,
    orderId: order.id,
    orderNumber: order.order_number,
    processedItems,
    errors: errors.length > 0 ? errors : undefined,
  })
}
