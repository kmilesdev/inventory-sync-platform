import { BaseConnector, SyncResult } from '../base'

export class EbayConnector extends BaseConnector {
  name = 'ebay'
  
  isConfigured(): boolean {
    return false
  }

  get supportsWebhooks(): boolean {
    return true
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
    return { success: false, error: 'eBay connector not implemented' }
  }

  async reconcile(): Promise<SyncResult> {
    return { created: 0, updated: 0, skipped: 0, errors: [], items: [] }
  }

  async listItem(itemId: string, price: number): Promise<{ success: boolean; listingId?: string; error?: string }> {
    console.log(`[eBay Stub] Would list item ${itemId} at $${price}`)
    return { success: false, error: 'eBay connector not implemented' }
  }

  async endListing(listingId: string): Promise<{ success: boolean; error?: string }> {
    console.log(`[eBay Stub] Would end listing ${listingId}`)
    return { success: false, error: 'eBay connector not implemented' }
  }
}

export const ebayConnector = new EbayConnector()
