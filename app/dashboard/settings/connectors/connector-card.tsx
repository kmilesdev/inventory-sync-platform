'use client'

import { useState } from 'react'
import { ConnectorSync } from '@prisma/client'

interface ConnectorInfo {
  name: string
  displayName: string
  description: string
  supportsWebhooks: boolean
  isConfigured: boolean
  sync: ConnectorSync | null
}

function formatDate(date: Date | null): string {
  if (!date) return 'Never'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'ACTIVE': return 'bg-green-100 text-green-800'
    case 'SYNCING': return 'bg-blue-100 text-blue-800'
    case 'ERROR': return 'bg-red-100 text-red-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

export function ConnectorCard({ connector }: { connector: ConnectorInfo }) {
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function handleSync(syncType: string) {
    setSyncing(true)
    setError(null)
    setSuccess(null)

    try {
      const res = await fetch('/api/connectors/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          connectorName: connector.name,
          syncType,
        }),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        setSuccess(`Sync complete: ${data.result?.created || 0} created, ${data.result?.updated || 0} updated`)
        setTimeout(() => window.location.reload(), 2000)
      } else {
        setError(data.error || 'Sync failed')
      }
    } catch {
      setError('Network error')
    } finally {
      setSyncing(false)
    }
  }

  const syncResult = connector.sync?.lastSyncResult as Record<string, number> | null

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-gray-900">{connector.displayName}</h3>
            {connector.sync && (
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(connector.sync.status)}`}>
                {connector.sync.status}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-1">{connector.description}</p>
        </div>
        <div className="flex items-center gap-2">
          {connector.supportsWebhooks && (
            <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded">
              Webhooks
            </span>
          )}
          <span className={`px-2 py-1 text-xs rounded ${
            connector.isConfigured ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
          }`}>
            {connector.isConfigured ? 'Configured' : 'Not Configured'}
          </span>
        </div>
      </div>

      {connector.sync && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4 p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-xs text-gray-500">Last Sync</p>
            <p className="text-sm font-medium text-gray-900">
              {formatDate(connector.sync.lastSyncAt)}
            </p>
          </div>
          {syncResult && (
            <>
              <div>
                <p className="text-xs text-gray-500">Created</p>
                <p className="text-sm font-medium text-gray-900">{syncResult.created || 0}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Updated</p>
                <p className="text-sm font-medium text-gray-900">{syncResult.updated || 0}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Skipped</p>
                <p className="text-sm font-medium text-gray-900">{syncResult.skipped || 0}</p>
              </div>
            </>
          )}
        </div>
      )}

      {connector.sync?.lastError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{connector.sync.lastError}</p>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-sm text-green-700">{success}</p>
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => handleSync('locations')}
          disabled={!connector.isConfigured || syncing}
          className="px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-50"
        >
          Sync Locations
        </button>
        <button
          onClick={() => handleSync('items')}
          disabled={!connector.isConfigured || syncing}
          className="px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-50"
        >
          Sync Items
        </button>
        <button
          onClick={() => handleSync('full')}
          disabled={!connector.isConfigured || syncing}
          className="px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          {syncing ? 'Syncing...' : 'Full Sync'}
        </button>
      </div>
    </div>
  )
}
