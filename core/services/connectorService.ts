import { prisma } from '@/lib/db'
import { ConnectorStatus } from '@prisma/client'
import { shopifyConnector } from '@/connectors/shopify'
import { BaseConnector, SyncResult } from '@/connectors/base'

export interface ConnectorInfo {
  name: string
  displayName: string
  description: string
  supportsWebhooks: boolean
  isConfigured: boolean
  connector: BaseConnector
}

const availableConnectors: ConnectorInfo[] = [
  {
    name: 'shopify',
    displayName: 'Shopify',
    description: 'Sync inventory with Shopify stores',
    supportsWebhooks: true,
    isConfigured: shopifyConnector.isConfigured(),
    connector: shopifyConnector,
  },
]

export function getAvailableConnectors(): ConnectorInfo[] {
  return availableConnectors.map(c => ({
    ...c,
    isConfigured: c.connector.isConfigured(),
  }))
}

export function getConnector(name: string): ConnectorInfo | undefined {
  return availableConnectors.find(c => c.name === name)
}

export async function getConnectorStatus(connectorName: string, orgId: string) {
  let sync = await prisma.connectorSync.findUnique({
    where: { connectorName_orgId: { connectorName, orgId } },
  })

  if (!sync) {
    sync = await prisma.connectorSync.create({
      data: {
        connectorName,
        orgId,
        status: 'INACTIVE',
      },
    })
  }

  return sync
}

export async function getOrgConnectors(orgId: string) {
  const connectors = getAvailableConnectors()
  
  const syncs = await prisma.connectorSync.findMany({
    where: { orgId },
  })
  
  const syncMap = new Map(syncs.map(s => [s.connectorName, s]))
  
  return connectors.map(c => ({
    ...c,
    sync: syncMap.get(c.name) || null,
  }))
}

export async function syncConnector(
  connectorName: string,
  orgId: string,
  syncType: 'locations' | 'items' | 'orders' | 'full'
): Promise<{ success: boolean; result?: SyncResult; error?: string }> {
  const connectorInfo = getConnector(connectorName)
  if (!connectorInfo) {
    return { success: false, error: 'Connector not found' }
  }

  if (!connectorInfo.isConfigured) {
    return { success: false, error: 'Connector not configured' }
  }

  await prisma.connectorSync.upsert({
    where: { connectorName_orgId: { connectorName, orgId } },
    create: {
      connectorName,
      orgId,
      status: 'SYNCING',
    },
    update: {
      status: 'SYNCING',
      lastError: null,
    },
  })

  try {
    let result: SyncResult
    
    switch (syncType) {
      case 'locations':
        result = await connectorInfo.connector.pullLocations()
        break
      case 'items':
        result = await connectorInfo.connector.pullItemsOrCatalog()
        break
      case 'orders':
        result = await connectorInfo.connector.pullOrders()
        break
      case 'full':
        const locResult = await connectorInfo.connector.pullLocations()
        const itemResult = await connectorInfo.connector.pullItemsOrCatalog()
        result = {
          created: locResult.created + itemResult.created,
          updated: locResult.updated + itemResult.updated,
          skipped: locResult.skipped + itemResult.skipped,
          errors: [...locResult.errors, ...itemResult.errors],
          items: [],
        }
        break
      default:
        return { success: false, error: 'Invalid sync type' }
    }

    const status: ConnectorStatus = result.errors.length > 0 ? 'ERROR' : 'ACTIVE'
    
    await prisma.connectorSync.update({
      where: { connectorName_orgId: { connectorName, orgId } },
      data: {
        status,
        lastSyncAt: new Date(),
        lastSyncResult: {
          created: result.created,
          updated: result.updated,
          skipped: result.skipped,
          errorCount: result.errors.length,
        },
        lastError: result.errors.length > 0 ? result.errors.join('; ') : null,
      },
    })

    return { success: true, result }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    
    await prisma.connectorSync.update({
      where: { connectorName_orgId: { connectorName, orgId } },
      data: {
        status: 'ERROR',
        lastError: errorMessage,
      },
    })

    return { success: false, error: errorMessage }
  }
}

export async function toggleConnector(
  connectorName: string,
  orgId: string,
  enabled: boolean
) {
  return prisma.connectorSync.upsert({
    where: { connectorName_orgId: { connectorName, orgId } },
    create: {
      connectorName,
      orgId,
      enabled,
      status: enabled ? 'INACTIVE' : 'INACTIVE',
    },
    update: { enabled },
  })
}
