import crypto from 'crypto'
import { prisma } from '@/lib/db'
import { getConfig } from '@/lib/config'
import {
  BaseConnector,
  SyncResult,
  LocationData,
  ItemData,
  OrderData,
  InventoryAdjustment,
  ReconcileResult,
} from '../base'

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

export interface ShopifyOrder {
  id: number
  order_number: number
  financial_status: string
  fulfillment_status: string | null
  line_items: Array<{
    variant_id: number
    quantity: number
    price: string
  }>
  created_at: string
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

async function fetchShopifyLocations(): Promise<ShopifyLocation[]> {
  const data = await shopifyRequest<{ locations: ShopifyLocation[] }>('locations.json')
  return data.locations
}

async function fetchShopifyProducts(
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

async function fetchInventoryLevels(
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

async function fetchShopifyOrders(
  params: { created_at_min?: string; status?: string } = {}
): Promise<ShopifyOrder[]> {
  const queryParams = new URLSearchParams()
  if (params.created_at_min) queryParams.set('created_at_min', params.created_at_min)
  if (params.status) queryParams.set('status', params.status)
  
  const endpoint = `orders.json${queryParams.toString() ? `?${queryParams.toString()}` : ''}`
  const data = await shopifyRequest<{ orders: ShopifyOrder[] }>(endpoint)
  return data.orders
}

export class ShopifyConnector extends BaseConnector {
  readonly name = 'shopify'
  readonly supportsWebhooks = true

  isConfigured(): boolean {
    return getShopifyConfig() !== null
  }

  async pullLocations(): Promise<SyncResult<LocationData>> {
    const result: SyncResult<LocationData> = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      items: [],
    }

    try {
      const shopifyLocations = await fetchShopifyLocations()

      for (const shopifyLoc of shopifyLocations) {
        if (!shopifyLoc.active) {
          result.skipped++
          continue
        }

        const externalId = shopifyLoc.id.toString()
        
        const existing = await prisma.location.findFirst({
          where: {
            externalSystem: 'shopify',
            externalId,
          },
        })

        const locationData: LocationData = {
          externalId,
          name: shopifyLoc.name,
          address: shopifyLoc.address1 || undefined,
          city: shopifyLoc.city || undefined,
          country: shopifyLoc.country || undefined,
          active: shopifyLoc.active,
        }

        if (existing) {
          await prisma.location.update({
            where: { id: existing.id },
            data: { name: shopifyLoc.name },
          })
          result.updated++
        } else {
          await prisma.location.create({
            data: {
              name: shopifyLoc.name,
              externalSystem: 'shopify',
              externalId,
            },
          })
          result.created++
        }

        result.items.push(locationData)
      }
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : 'Unknown error')
    }

    return result
  }

  async pullItemsOrCatalog(options?: {
    defaultLocationId?: string
    sinceId?: string
  }): Promise<SyncResult<ItemData>> {
    const result: SyncResult<ItemData> = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      items: [],
    }

    try {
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

      let sinceId = options?.sinceId ? parseInt(options.sinceId) : 0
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

            if (!location && options?.defaultLocationId) {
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

            const itemData: ItemData = {
              externalId: externalProductId,
              externalVariantId,
              externalInventoryItemId: variant.inventory_item_id.toString(),
              sku,
              title: product.title,
              category: category || undefined,
              size: size || undefined,
              price,
              locationExternalId: shopifyLocationId,
            }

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
            }

            result.items.push(itemData)
          }
        }

        if (products.length < 250) {
          hasMore = false
        }
      }
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : 'Unknown error')
    }

    return result
  }

  async pullOrders(options?: {
    since?: Date
    status?: string
  }): Promise<SyncResult<OrderData>> {
    const result: SyncResult<OrderData> = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      items: [],
    }

    try {
      const orders = await fetchShopifyOrders({
        created_at_min: options?.since?.toISOString(),
        status: options?.status || 'any',
      })

      for (const order of orders) {
        const orderData: OrderData = {
          externalId: order.id.toString(),
          orderNumber: order.order_number.toString(),
          status: this.mapOrderStatus(order.financial_status, order.fulfillment_status),
          lineItems: order.line_items.map(li => ({
            externalVariantId: li.variant_id.toString(),
            quantity: li.quantity,
            price: parseFloat(li.price),
          })),
          createdAt: new Date(order.created_at),
        }

        result.items.push(orderData)
        result.created++
      }
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : 'Unknown error')
    }

    return result
  }

  private mapOrderStatus(
    financial: string,
    fulfillment: string | null
  ): 'pending' | 'paid' | 'fulfilled' | 'cancelled' {
    if (financial === 'refunded' || financial === 'voided') return 'cancelled'
    if (fulfillment === 'fulfilled') return 'fulfilled'
    if (financial === 'paid') return 'paid'
    return 'pending'
  }

  async pushInventoryAdjustment(adjustment: InventoryAdjustment): Promise<{
    success: boolean
    error?: string
  }> {
    try {
      const location = await prisma.location.findFirst({
        where: {
          externalSystem: 'shopify',
          externalId: adjustment.locationExternalId,
        },
      })

      if (!location) {
        return { success: false, error: 'Location not found' }
      }

      const item = await prisma.item.findUnique({
        where: { id: adjustment.itemId },
      })

      if (!item?.externalInventoryItemId) {
        return { success: false, error: 'Item not linked to Shopify inventory' }
      }

      await shopifyRequest('inventory_levels/set.json', {
        method: 'POST',
        body: {
          location_id: parseInt(adjustment.locationExternalId),
          inventory_item_id: parseInt(item.externalInventoryItemId),
          available: adjustment.quantity,
        },
      })

      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  async reconcile(locationId?: string): Promise<ReconcileResult> {
    const result: ReconcileResult = {
      matched: 0,
      mismatched: 0,
      missingLocal: 0,
      missingExternal: 0,
      details: [],
    }

    try {
      const locationWhere = locationId
        ? { id: locationId, externalSystem: 'shopify' }
        : { externalSystem: 'shopify' }

      const locations = await prisma.location.findMany({ where: locationWhere })
      const locationIds = locations.map(l => parseInt(l.externalId!)).filter(Boolean)

      if (locationIds.length === 0) {
        result.details.push({ issue: 'No Shopify locations found' })
        return result
      }

      const inventoryLevels = await fetchInventoryLevels(locationIds)
      const externalInventory = new Map<string, number>()

      for (const level of inventoryLevels) {
        externalInventory.set(level.inventory_item_id.toString(), level.available)
      }

      const items = await prisma.item.findMany({
        where: {
          externalInventoryItemId: { not: null },
          location: { externalSystem: 'shopify' },
        },
      })

      for (const item of items) {
        const externalQty = externalInventory.get(item.externalInventoryItemId!)
        const localQty = item.status === 'IN_STOCK' ? 1 : 0

        if (externalQty === undefined) {
          result.missingExternal++
          result.details.push({
            itemId: item.id,
            externalId: item.externalInventoryItemId!,
            issue: 'Item not found in Shopify inventory',
          })
        } else if (externalQty !== localQty) {
          result.mismatched++
          result.details.push({
            itemId: item.id,
            externalId: item.externalInventoryItemId!,
            issue: `Quantity mismatch: local=${localQty}, external=${externalQty}`,
          })
        } else {
          result.matched++
        }

        externalInventory.delete(item.externalInventoryItemId!)
      }

      result.missingLocal = externalInventory.size
      externalInventory.forEach((_, invItemId) => {
        result.details.push({
          externalId: invItemId,
          issue: 'Shopify inventory item not in local database',
        })
      })
    } catch (error) {
      result.details.push({
        issue: error instanceof Error ? error.message : 'Unknown error',
      })
    }

    return result
  }
}

export const shopifyConnector = new ShopifyConnector()

export { verifyWebhookSignature as verifyShopifyWebhookSignature }
export const syncLocations = () => shopifyConnector.pullLocations()
export const syncProducts = (options?: { defaultLocationId?: string }) =>
  shopifyConnector.pullItemsOrCatalog(options)
export const isConfigured = () => shopifyConnector.isConfigured()
