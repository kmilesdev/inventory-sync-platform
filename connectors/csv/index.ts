import { prisma } from '@/lib/db'
import {
  BaseConnector,
  SyncResult,
  LocationData,
  ItemData,
  OrderData,
  InventoryAdjustment,
  ReconcileResult,
} from '../base'

export interface CSVLocationRow {
  external_id: string
  name: string
  address?: string
  city?: string
  country?: string
}

export interface CSVItemRow {
  external_id: string
  sku: string
  title: string
  category?: string
  size?: string
  condition?: string
  price: string
  cost?: string
  location_external_id?: string
}

export function parseCSV(content: string): string[][] {
  const lines = content.trim().split('\n')
  return lines.map(line => {
    const values: string[] = []
    let current = ''
    let inQuotes = false
    
    for (const char of line) {
      if (char === '"') {
        inQuotes = !inQuotes
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }
    values.push(current.trim())
    return values
  })
}

export function csvToObjects(content: string): Record<string, string>[] {
  const rows = parseCSV(content)
  if (rows.length < 2) return []
  
  const headers = rows[0].map(h => h.toLowerCase().replace(/\s+/g, '_'))
  
  return rows.slice(1).map(row => {
    const obj: Record<string, string> = {}
    headers.forEach((header, i) => {
      obj[header] = row[i] || ''
    })
    return obj
  })
}

export class CSVConnector extends BaseConnector {
  readonly name = 'csv'
  readonly supportsWebhooks = false

  private locationData: CSVLocationRow[] = []
  private itemData: CSVItemRow[] = []

  isConfigured(): boolean {
    return true
  }

  loadLocationsFromCSV(content: string): void {
    this.locationData = csvToObjects(content) as unknown as CSVLocationRow[]
  }

  loadItemsFromCSV(content: string): void {
    this.itemData = csvToObjects(content) as unknown as CSVItemRow[]
  }

  async pullLocations(): Promise<SyncResult<LocationData>> {
    const result: SyncResult<LocationData> = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      items: [],
    }

    for (const row of this.locationData) {
      if (!row.external_id || !row.name) {
        result.skipped++
        result.errors.push(`Skipped row: missing external_id or name`)
        continue
      }

      const existing = await prisma.location.findFirst({
        where: {
          externalSystem: 'csv',
          externalId: row.external_id,
        },
      })

      const locationData: LocationData = {
        externalId: row.external_id,
        name: row.name,
        address: row.address,
        city: row.city,
        country: row.country,
        active: true,
      }

      if (existing) {
        await prisma.location.update({
          where: { id: existing.id },
          data: { name: row.name },
        })
        result.updated++
      } else {
        await prisma.location.create({
          data: {
            name: row.name,
            externalSystem: 'csv',
            externalId: row.external_id,
          },
        })
        result.created++
      }

      result.items.push(locationData)
    }

    return result
  }

  async pullItemsOrCatalog(options?: {
    defaultLocationId?: string
  }): Promise<SyncResult<ItemData>> {
    const result: SyncResult<ItemData> = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      items: [],
    }

    for (const row of this.itemData) {
      if (!row.sku || !row.title) {
        result.skipped++
        result.errors.push(`Skipped row: missing sku or title`)
        continue
      }

      let locationId = options?.defaultLocationId

      if (row.location_external_id) {
        const location = await prisma.location.findFirst({
          where: {
            externalSystem: 'csv',
            externalId: row.location_external_id,
          },
        })
        if (location) {
          locationId = location.id
        }
      }

      if (!locationId) {
        result.skipped++
        result.errors.push(`Skipped ${row.sku}: no location found`)
        continue
      }

      const price = parseFloat(row.price) || 0
      const cost = row.cost ? parseFloat(row.cost) : undefined

      const existing = await prisma.item.findUnique({
        where: { sku: row.sku },
      })

      const itemData: ItemData = {
        externalId: row.external_id || row.sku,
        sku: row.sku,
        title: row.title,
        category: row.category,
        size: row.size,
        condition: row.condition,
        price,
        cost,
        locationExternalId: row.location_external_id,
      }

      if (existing) {
        await prisma.item.update({
          where: { id: existing.id },
          data: {
            title: row.title,
            category: row.category || null,
            size: row.size || null,
            condition: row.condition || null,
            price,
            cost,
          },
        })
        result.updated++
      } else {
        const created = await prisma.item.create({
          data: {
            sku: row.sku,
            title: row.title,
            category: row.category || null,
            size: row.size || null,
            condition: row.condition || null,
            price,
            cost,
            status: 'IN_STOCK',
            locationId,
          },
        })

        await prisma.inventoryEvent.create({
          data: {
            type: 'CREATED',
            itemId: created.id,
            locationId,
            source: 'csv-import',
            metadata: { externalId: row.external_id },
          },
        })

        result.created++
      }

      result.items.push(itemData)
    }

    return result
  }

  async pullOrders(): Promise<SyncResult<OrderData>> {
    return {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: ['CSV connector does not support order import'],
      items: [],
    }
  }

  async pushInventoryAdjustment(): Promise<{ success: boolean; error?: string }> {
    return {
      success: false,
      error: 'CSV connector does not support inventory push',
    }
  }

  async reconcile(): Promise<ReconcileResult> {
    return {
      matched: 0,
      mismatched: 0,
      missingLocal: 0,
      missingExternal: 0,
      details: [{ issue: 'CSV connector does not support reconciliation' }],
    }
  }
}

export const csvConnector = new CSVConnector()
