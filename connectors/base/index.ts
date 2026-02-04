export interface LocationData {
  externalId: string
  name: string
  address?: string
  city?: string
  country?: string
  active: boolean
}

export interface ItemData {
  externalId: string
  externalVariantId?: string
  externalInventoryItemId?: string
  sku: string
  title: string
  category?: string
  size?: string
  condition?: string
  price: number
  cost?: number
  locationExternalId?: string
}

export interface OrderLineItem {
  externalVariantId: string
  quantity: number
  price: number
}

export interface OrderData {
  externalId: string
  orderNumber: string
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled'
  lineItems: OrderLineItem[]
  createdAt: Date
}

export interface InventoryAdjustment {
  itemId: string
  externalInventoryItemId?: string
  locationExternalId: string
  quantity: number
  reason?: string
}

export interface ReconcileResult {
  matched: number
  mismatched: number
  missingLocal: number
  missingExternal: number
  details: Array<{
    itemId?: string
    externalId?: string
    issue: string
  }>
}

export interface SyncResult<T = unknown> {
  created: number
  updated: number
  skipped: number
  errors: string[]
  items: T[]
}

export interface Connector {
  readonly name: string
  readonly supportsWebhooks: boolean

  isConfigured(): boolean

  pullLocations(): Promise<SyncResult<LocationData>>

  pullItemsOrCatalog(options?: {
    defaultLocationId?: string
    sinceId?: string
  }): Promise<SyncResult<ItemData>>

  pullOrders(options?: {
    since?: Date
    status?: string
  }): Promise<SyncResult<OrderData>>

  pushInventoryAdjustment(adjustment: InventoryAdjustment): Promise<{
    success: boolean
    error?: string
  }>

  reconcile(locationId?: string): Promise<ReconcileResult>
}

export abstract class BaseConnector implements Connector {
  abstract readonly name: string
  abstract readonly supportsWebhooks: boolean

  abstract isConfigured(): boolean
  abstract pullLocations(): Promise<SyncResult<LocationData>>
  abstract pullItemsOrCatalog(options?: { defaultLocationId?: string; sinceId?: string }): Promise<SyncResult<ItemData>>
  abstract pullOrders(options?: { since?: Date; status?: string }): Promise<SyncResult<OrderData>>
  abstract pushInventoryAdjustment(adjustment: InventoryAdjustment): Promise<{ success: boolean; error?: string }>
  abstract reconcile(locationId?: string): Promise<ReconcileResult>
}
