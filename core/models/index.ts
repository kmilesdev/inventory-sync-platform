export interface BaseEntity {
  id: string
  createdAt: Date
  updatedAt: Date
}

export interface Product extends BaseEntity {
  title: string
  description: string | null
  sku: string
  price: number
  inventory: number
  externalId: string | null
  source: 'internal' | 'shopify' | string
}

export interface Order extends BaseEntity {
  orderNumber: string
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  totalAmount: number
  customerId: string | null
  externalId: string | null
  source: 'internal' | 'shopify' | string
}

export interface Customer extends BaseEntity {
  email: string
  firstName: string | null
  lastName: string | null
  externalId: string | null
  source: 'internal' | 'shopify' | string
}
