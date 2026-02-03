import { Product, Order, Customer } from '@/core/models'

export interface ShopifyConfig {
  shopDomain: string
  accessToken: string
  apiVersion: string
}

export interface ShopifyConnector {
  config: ShopifyConfig | null
  isConfigured(): boolean
  fetchProducts(): Promise<Product[]>
  fetchOrders(): Promise<Order[]>
  fetchCustomers(): Promise<Customer[]>
  syncProduct(product: Product): Promise<void>
}

export function createShopifyConnector(): ShopifyConnector {
  const config: ShopifyConfig | null = process.env.SHOPIFY_SHOP_DOMAIN &&
    process.env.SHOPIFY_ACCESS_TOKEN
    ? {
        shopDomain: process.env.SHOPIFY_SHOP_DOMAIN,
        accessToken: process.env.SHOPIFY_ACCESS_TOKEN,
        apiVersion: process.env.SHOPIFY_API_VERSION || '2024-01',
      }
    : null

  return {
    config,

    isConfigured(): boolean {
      return config !== null
    },

    async fetchProducts(): Promise<Product[]> {
      if (!config) {
        throw new Error('Shopify connector not configured')
      }
      return []
    },

    async fetchOrders(): Promise<Order[]> {
      if (!config) {
        throw new Error('Shopify connector not configured')
      }
      return []
    },

    async fetchCustomers(): Promise<Customer[]> {
      if (!config) {
        throw new Error('Shopify connector not configured')
      }
      return []
    },

    async syncProduct(product: Product): Promise<void> {
      if (!config) {
        throw new Error('Shopify connector not configured')
      }
    },
  }
}

export const shopifyConnector = createShopifyConnector()
