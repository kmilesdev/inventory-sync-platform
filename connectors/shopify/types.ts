export interface ShopifyProduct {
  id: number
  title: string
  body_html: string | null
  vendor: string
  product_type: string
  created_at: string
  updated_at: string
  handle: string
  status: 'active' | 'archived' | 'draft'
  variants: ShopifyVariant[]
}

export interface ShopifyVariant {
  id: number
  product_id: number
  title: string
  price: string
  sku: string
  inventory_quantity: number
}

export interface ShopifyOrder {
  id: number
  order_number: number
  email: string
  created_at: string
  updated_at: string
  total_price: string
  financial_status: string
  fulfillment_status: string | null
  customer: ShopifyCustomer | null
  line_items: ShopifyLineItem[]
}

export interface ShopifyLineItem {
  id: number
  product_id: number
  variant_id: number
  title: string
  quantity: number
  price: string
}

export interface ShopifyCustomer {
  id: number
  email: string
  first_name: string
  last_name: string
  created_at: string
  updated_at: string
}
