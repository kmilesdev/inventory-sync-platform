'use client'

import { useState, useEffect } from 'react'

interface Listing {
  id: string
  status: string
  listedPrice: string | null
  listingUrl: string | null
  lastError: string | null
  lastSyncAt: string | null
  channel: { id: string; name: string; type: string }
}

interface Channel {
  id: string
  name: string
  type: string
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'ACTIVE': return 'bg-green-100 text-green-800'
    case 'SOLD': return 'bg-gray-100 text-gray-800'
    case 'PENDING': return 'bg-yellow-100 text-yellow-800'
    case 'ERROR': return 'bg-red-100 text-red-800'
    case 'DRAFT': return 'bg-blue-100 text-blue-800'
    default: return 'bg-gray-100 text-gray-600'
  }
}

interface Props {
  itemId: string
  currentPrice: number
  featureEnabled: boolean
}

export function ChannelListings({ itemId, currentPrice, featureEnabled }: Props) {
  const [listings, setListings] = useState<Listing[]>([])
  const [channels, setChannels] = useState<Channel[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [selectedChannel, setSelectedChannel] = useState('')

  async function fetchData() {
    try {
      const [listingsRes, channelsRes] = await Promise.all([
        fetch(`/api/channels/list?itemId=${itemId}`),
        fetch('/api/channels'),
      ])
      
      if (listingsRes.ok) {
        const data = await listingsRes.json()
        setListings(data.listings)
      }
      
      if (channelsRes.ok) {
        const data = await channelsRes.json()
        setChannels(data.channels || [])
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleAddListing() {
    if (!selectedChannel) return
    setAdding(true)
    try {
      const res = await fetch('/api/channels/list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId,
          channelId: selectedChannel,
          price: currentPrice,
        }),
      })
      if (res.ok) {
        fetchData()
        setSelectedChannel('')
      }
    } finally {
      setAdding(false)
    }
  }

  useEffect(() => {
    if (featureEnabled) {
      fetchData()
    } else {
      setLoading(false)
    }
  }, [featureEnabled, itemId])

  if (!featureEnabled) {
    return null
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <p className="text-sm text-gray-500">Loading channels...</p>
      </div>
    )
  }

  const listedChannelIds = listings.map(l => l.channel.id)
  const availableChannels = channels.filter(c => !listedChannelIds.includes(c.id))

  return (
    <div className="bg-white rounded-lg shadow p-4 space-y-4">
      <h4 className="text-sm font-medium text-gray-900">Channel Listings</h4>

      {listings.length === 0 ? (
        <p className="text-sm text-gray-500">Not listed on any channels</p>
      ) : (
        <div className="space-y-2">
          {listings.map((listing) => (
            <div key={listing.id} className="p-2 bg-gray-50 rounded">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium text-gray-900">{listing.channel.name}</span>
                  <span className={`ml-2 px-1.5 py-0.5 text-xs rounded ${getStatusColor(listing.status)}`}>
                    {listing.status}
                  </span>
                </div>
                <div className="text-right text-sm">
                  {listing.listedPrice && (
                    <span className="text-gray-600">${Number(listing.listedPrice).toFixed(2)}</span>
                  )}
                  {listing.listingUrl && (
                    <a href={listing.listingUrl} target="_blank" rel="noopener noreferrer" className="ml-2 text-blue-600 hover:underline">
                      View
                    </a>
                  )}
                </div>
              </div>
              {listing.lastError && (
                <div className="mt-1 text-xs text-red-600 bg-red-50 p-1 rounded">
                  {listing.lastError}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {availableChannels.length > 0 && (
        <div className="flex gap-2">
          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            className="flex-1 text-sm border border-gray-300 rounded px-2 py-1"
          >
            <option value="">Select channel...</option>
            {availableChannels.map((ch) => (
              <option key={ch.id} value={ch.id}>{ch.name}</option>
            ))}
          </select>
          <button
            onClick={handleAddListing}
            disabled={!selectedChannel || adding}
            className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {adding ? 'Adding...' : 'List'}
          </button>
        </div>
      )}
    </div>
  )
}
