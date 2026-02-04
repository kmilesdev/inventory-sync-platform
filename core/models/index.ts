export interface BaseEntity {
  id: string
  createdAt: Date
}

export interface BaseEntityWithUpdate extends BaseEntity {
  updatedAt: Date
}

export type ItemStatus = 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'IN_TRANSIT' | 'DAMAGED' | 'RETURNED'

export type ItemSubStatus = 'BACKROOM' | 'FLOOR'

export type InventoryEventType = 
  | 'CREATED' 
  | 'UPDATED' 
  | 'RESERVED' 
  | 'RELEASED' 
  | 'SOLD' 
  | 'RETURNED' 
  | 'TRANSFERRED_OUT' 
  | 'TRANSFERRED_IN' 
  | 'ADJUSTED'

export type TransferStatus = 'PENDING' | 'IN_TRANSIT' | 'RECEIVED' | 'CANCELLED'

export type UserRole = 'ADMIN' | 'MANAGER' | 'STAFF'

export interface Location extends BaseEntityWithUpdate {
  name: string
  externalSystem: string | null
  externalId: string | null
}

export interface Item extends BaseEntityWithUpdate {
  sku: string
  title: string
  category: string | null
  size: string | null
  condition: string | null
  conditionGrade: string | null
  authenticationNotes: string | null
  photos: string[] | null
  price: number
  cost: number | null
  status: ItemStatus
  subStatus: ItemSubStatus | null
  locationId: string
  externalProductId: string | null
  externalVariantId: string | null
  externalInventoryItemId: string | null
}

export interface InventoryEvent extends BaseEntity {
  type: InventoryEventType
  itemId: string
  locationId: string
  source: string | null
  metadata: Record<string, unknown> | null
}

export interface Hold extends BaseEntity {
  itemId: string
  expiresAt: Date
  reason: string | null
}

export interface Transfer extends BaseEntity {
  itemId: string
  fromLocationId: string
  toLocationId: string
  status: TransferStatus
  receivedAt: Date | null
}

export interface User extends BaseEntityWithUpdate {
  email: string
  role: UserRole
}

export interface Product extends BaseEntityWithUpdate {
  title: string
  description: string | null
  sku: string
  price: number
  inventory: number
  externalId: string | null
  source: 'internal' | 'shopify' | string
}

export interface Order extends BaseEntityWithUpdate {
  orderNumber: string
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  totalAmount: number
  customerId: string | null
  externalId: string | null
  source: 'internal' | 'shopify' | string
}

export interface Customer extends BaseEntityWithUpdate {
  email: string
  firstName: string | null
  lastName: string | null
  externalId: string | null
  source: 'internal' | 'shopify' | string
}
