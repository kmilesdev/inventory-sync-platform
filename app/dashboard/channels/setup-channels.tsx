'use client'

import { useState } from 'react'

const CHANNEL_OPTIONS = [
  { type: 'SHOPIFY', name: 'Shopify', description: 'Sync with your Shopify store' },
  { type: 'EBAY', name: 'eBay', description: 'List on eBay marketplace (scaffold)' },
  { type: 'STOCKX', name: 'StockX', description: 'List sneakers on StockX (scaffold)' },
  { type: 'GOAT', name: 'GOAT', description: 'List sneakers on GOAT (scaffold)' },
]

interface Props {
  orgId: string
  existingTypes?: string[]
}

export function SetupChannels({ orgId, existingTypes = [] }: Props) {
  const [adding, setAdding] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const availableChannels = CHANNEL_OPTIONS.filter(c => !existingTypes.includes(c.type))

  async function handleAdd(type: string, name: string) {
    setAdding(type)
    setError(null)
    try {
      const res = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, name }),
      })
      if (res.ok) {
        window.location.reload()
      } else {
        const data = await res.json()
        setError(data.error || 'Failed to add channel')
      }
    } catch {
      setError('Network error')
    } finally {
      setAdding(null)
    }
  }

  if (availableChannels.length === 0) return null

  return (
    <div className="bg-gray-50 rounded-lg p-6">
      <h3 className="font-medium text-gray-900 mb-4">Add Sales Channel</h3>
      
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {availableChannels.map((channel) => (
          <div 
            key={channel.type}
            className="bg-white rounded-lg border border-gray-200 p-4 flex items-center justify-between"
          >
            <div>
              <h4 className="font-medium text-gray-900">{channel.name}</h4>
              <p className="text-sm text-gray-500">{channel.description}</p>
            </div>
            <button
              onClick={() => handleAdd(channel.type, channel.name)}
              disabled={adding === channel.type}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {adding === channel.type ? 'Adding...' : 'Add'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
