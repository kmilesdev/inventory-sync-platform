import { BaseConnector, SyncResult } from '../base'

export class GoatConnector extends BaseConnector {
  name = 'goat'
  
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
    return { success: false, error: 'GOAT connector not implemented' }
  }

  async reconcile(): Promise<SyncResult> {
    return { created: 0, updated: 0, skipped: 0, errors: [], items: [] }
  }

  async createListing(itemId: string, price: number): Promise<{ success: boolean; listingId?: string; error?: string }> {
    console.log(`[GOAT Stub] Would create listing for ${itemId} at $${price}`)
    return { success: false, error: 'GOAT connector not implemented' }
  }

  async deleteListing(listingId: string): Promise<{ success: boolean; error?: string }> {
    console.log(`[GOAT Stub] Would delete listing ${listingId}`)
    return { success: false, error: 'GOAT connector not implemented' }
  }
}

export const goatConnector = new GoatConnector()
