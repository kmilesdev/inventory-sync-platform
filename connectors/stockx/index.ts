import { BaseConnector, SyncResult } from '../base'

export class StockXConnector extends BaseConnector {
  name = 'stockx'
  
  isConfigured(): boolean {
    return false
  }

  get supportsWebhooks(): boolean {
    return false
  }

  async pullLocations(): Promise<SyncResult> {
    return { created: 0, updated: 0, skipped: 0, errors: [], items: [] }
  }

  async pullItemsOrCatalog(): Promise<SyncResult> {
    return { created: 0, updated: 0, skipped: 0, errors: [], items: [] }
  }

  async pullOrders(): Promise<SyncResult> {
    return { created: 0, updated: 0, skipped: 0, errors: [], items: [] }
  }

  async pushInventoryAdjustment(): Promise<{ success: boolean; error?: string }> {
    return { success: false, error: 'StockX connector not implemented' }
  }

  async reconcile(): Promise<SyncResult> {
    return { created: 0, updated: 0, skipped: 0, errors: [], items: [] }
  }

  async createAsk(itemId: string, price: number): Promise<{ success: boolean; askId?: string; error?: string }> {
    console.log(`[StockX Stub] Would create ask for ${itemId} at $${price}`)
    return { success: false, error: 'StockX connector not implemented' }
  }

  async cancelAsk(askId: string): Promise<{ success: boolean; error?: string }> {
    console.log(`[StockX Stub] Would cancel ask ${askId}`)
    return { success: false, error: 'StockX connector not implemented' }
  }
}

export const stockxConnector = new StockXConnector()
