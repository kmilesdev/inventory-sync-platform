import crypto from 'crypto'
import { prisma } from '@/lib/db'
import { getConfig } from '@/lib/config'

export interface ShopifyConfig {
  shopDomain: string
  accessToken: string
  apiVersion: string
}

export interface ShopifyLocation {
  id: number
  name: string
  address1: string | null
  address2: string | null
  city: string | null
  province: string | null
  country: string | null
  zip: string | null
  phone: string | null
  active: boolean
  legacy: boolean
}

export interface ShopifyVariant {
  id: number
  product_id: number
  title: string
  price: string
  sku: string
  inventory_item_id: number
  inventory_quantity: number
}

export interface ShopifyProduct {
  id: number
  title: string
  body_html: string | null
  vendor: string | null
  product_type: string | null
  status: string
  variants: ShopifyVariant[]
  options: Array<{ name: string; values: string[] }>
}

export interface ShopifyInventoryLevel {
  inventory_item_id: number
  location_id: number
  available: number
}

export interface LocationSyncResult {
  created: number
  updated: number
  locations: Array<{ id: string; name: string; externalId: string }>
}

export interface ProductSyncResult {
  created: number
  updated: number
  skipped: number
  items: Array<{ id: string; sku: string; externalProductId: string; externalVariantId: string }>
}

function getShopifyConfig(): ShopifyConfig | null {
  const config = getConfig()
  if (!config.shopify.shopDomain || !config.shopify.accessToken) {
    return null
  }
  return {
    shopDomain: config.shopify.shopDomain,
    accessToken: config.shopify.accessToken,
    apiVersion: config.shopify.apiVersion,
  }
}

export function verifyWebhookSignature(
  rawBody: string | Buffer,
  hmacHeader: string
): boolean {
  const config = getConfig()
  const secret = config.shopify.webhookSecret
  
  if (!secret) {
    console.warn('SHOPIFY_WEBHOOK_SECRET not configured')
    return false
  }

  const body = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8')
  const hash = crypto
    .createHmac('sha256', secret)
    .update(body, 'utf8')
    .digest('base64')

  return crypto.timingSafeEqual(
    Buffer.from(hash),
    Buffer.from(hmacHeader)
  )
}

async function shopifyRequest<T>(
  endpoint: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const config = getShopifyConfig()
  if (!config) {
    throw new Error('Shopify not configured. Set SHOPIFY_SHOP_DOMAIN and SHOPIFY_ACCESS_TOKEN.')
  }

  const url = `https://${config.shopDomain}/admin/api/${config.apiVersion}/${endpoint}`
  
  const response = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      'X-Shopify-Access-Token': config.accessToken,
      'Content-Type': 'application/json',
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Shopify API error ${response.status}: ${text}`)
  }

  return response.json()
}

export async function fetchShopifyLocations(): Promise<ShopifyLocation[]> {
  const data = await shopifyRequest<{ locations: ShopifyLocation[] }>('locations.json')
  return data.locations
}

export async function fetchShopifyProducts(
  params: { limit?: number; since_id?: number; status?: string } = {}
): Promise<ShopifyProduct[]> {
  const queryParams = new URLSearchParams()
  if (params.limit) queryParams.set('limit', params.limit.toString())
  if (params.since_id) queryParams.set('since_id', params.since_id.toString())
  if (params.status) queryParams.set('status', params.status)
  
  const endpoint = `products.json${queryParams.toString() ? `?${queryParams.toString()}` : ''}`
  const data = await shopifyRequest<{ products: ShopifyProduct[] }>(endpoint)
  return data.products
}

export async function fetchInventoryLevels(
  locationIds: number[]
): Promise<ShopifyInventoryLevel[]> {
  const allLevels: ShopifyInventoryLevel[] = []
  
  for (const locationId of locationIds) {
    const data = await shopifyRequest<{ inventory_levels: ShopifyInventoryLevel[] }>(
      `inventory_levels.json?location_ids=${locationId}`
    )
    allLevels.push(...data.inventory_levels)
  }
  
  return allLevels
}

export async function syncLocations(): Promise<LocationSyncResult> {
  const shopifyLocations = await fetchShopifyLocations()
  const result: LocationSyncResult = { created: 0, updated: 0, locations: [] }

  for (const shopifyLoc of shopifyLocations) {
    if (!shopifyLoc.active) continue

    const externalId = shopifyLoc.id.toString()
    
    const existing = await prisma.location.findFirst({
      where: {
        externalSystem: 'shopify',
        externalId,
      },
    })

    if (existing) {
      await prisma.location.update({
        where: { id: existing.id },
        data: { name: shopifyLoc.name },
      })
      result.updated++
      result.locations.push({ id: existing.id, name: shopifyLoc.name, externalId })
    } else {
      const created = await prisma.location.create({
        data: {
          name: shopifyLoc.name,
          externalSystem: 'shopify',
          externalId,
        },
      })
      result.created++
      result.locations.push({ id: created.id, name: shopifyLoc.name, externalId })
    }
  }

  return result
}

export async function syncProducts(options: {
  defaultLocationId?: string
} = {}): Promise<ProductSyncResult> {
  const result: ProductSyncResult = { created: 0, updated: 0, skipped: 0, items: [] }
  
  const shopifyLocations = await fetchShopifyLocations()
  const activeLocationIds = shopifyLocations.filter(l => l.active).map(l => l.id)
  
  const inventoryLevels = await fetchInventoryLevels(activeLocationIds)
  const inventoryByItem = new Map<number, { locationId: number; available: number }>()
  
  for (const level of inventoryLevels) {
    const existing = inventoryByItem.get(level.inventory_item_id)
    if (!existing || level.available > existing.available) {
      inventoryByItem.set(level.inventory_item_id, {
        locationId: level.location_id,
        available: level.available,
      })
    }
  }

  let sinceId = 0
  let hasMore = true

  while (hasMore) {
    const products = await fetchShopifyProducts({
      limit: 250,
      since_id: sinceId,
      status: 'active',
    })

    if (products.length === 0) {
      hasMore = false
      break
    }

    sinceId = products[products.length - 1].id

    for (const product of products) {
      for (const variant of product.variants) {
        const inventory = inventoryByItem.get(variant.inventory_item_id)
        
        if (!inventory || inventory.available !== 1) {
          result.skipped++
          continue
        }

        const externalProductId = product.id.toString()
        const externalVariantId = variant.id.toString()

        const shopifyLocationId = inventory.locationId.toString()
        let location = await prisma.location.findFirst({
          where: {
            externalSystem: 'shopify',
            externalId: shopifyLocationId,
          },
        })

        if (!location && options.defaultLocationId) {
          location = await prisma.location.findUnique({
            where: { id: options.defaultLocationId },
          })
        }

        if (!location) {
          result.skipped++
          continue
        }

        const existing = await prisma.item.findFirst({
          where: {
            externalProductId,
            externalVariantId,
          },
        })

        const category = product.product_type || null
        const size = variant.title !== 'Default Title' ? variant.title : null
        const sku = variant.sku || `SHOPIFY-${variant.id}`
        const price = parseFloat(variant.price)

        if (existing) {
          await prisma.item.update({
            where: { id: existing.id },
            data: {
              title: product.title,
              category,
              size,
              price,
              locationId: location.id,
              externalInventoryItemId: variant.inventory_item_id.toString(),
            },
          })
          result.updated++
          result.items.push({
            id: existing.id,
            sku: existing.sku,
            externalProductId,
            externalVariantId,
          })
        } else {
          const existingSku = await prisma.item.findUnique({ where: { sku } })
          const finalSku = existingSku ? `${sku}-${externalVariantId}` : sku

          const created = await prisma.item.create({
            data: {
              sku: finalSku,
              title: product.title,
              category,
              size,
              price,
              status: 'IN_STOCK',
              locationId: location.id,
              externalProductId,
              externalVariantId,
              externalInventoryItemId: variant.inventory_item_id.toString(),
            },
          })

          await prisma.inventoryEvent.create({
            data: {
              type: 'CREATED',
              itemId: created.id,
              locationId: location.id,
              source: 'shopify-sync',
              metadata: { externalProductId, externalVariantId },
            },
          })

          result.created++
          result.items.push({
            id: created.id,
            sku: finalSku,
            externalProductId,
            externalVariantId,
          })
        }
      }
    }

    if (products.length < 250) {
      hasMore = false
    }
  }

  return result
}

export function isConfigured(): boolean {
  return getShopifyConfig() !== null
}
