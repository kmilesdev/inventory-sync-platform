'use client'

import { useState } from 'react'

interface ChannelStat {
  id: string
  name: string
  type: string
  enabled: boolean
  totalListings: number
  statusCounts: Record<string, number>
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

export function ChannelList({ channels }: { channels: ChannelStat[] }) {
  const [toggling, setToggling] = useState<string | null>(null)

  async function handleToggle(channelId: string, currentlyEnabled: boolean) {
    setToggling(channelId)
    try {
      await fetch('/api/channels', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId, enabled: !currentlyEnabled }),
      })
      window.location.reload()
    } finally {
      setToggling(null)
    }
  }

  return (
    <div className="grid gap-4">
      {channels.map((channel) => (
        <div key={channel.id} className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-medium text-gray-900">{channel.name}</h3>
              <span className={`px-2 py-0.5 text-xs font-medium rounded ${
                channel.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
              }`}>
                {channel.enabled ? 'Active' : 'Disabled'}
              </span>
            </div>
            <button
              onClick={() => handleToggle(channel.id, channel.enabled)}
              disabled={toggling === channel.id}
              className={`px-3 py-1.5 text-sm rounded-md disabled:opacity-50 ${
                channel.enabled 
                  ? 'text-red-600 hover:bg-red-50' 
                  : 'text-green-600 hover:bg-green-50'
              }`}
            >
              {toggling === channel.id ? 'Updating...' : channel.enabled ? 'Disable' : 'Enable'}
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div>
              <p className="text-xs text-gray-500">Total Listings</p>
              <p className="text-2xl font-semibold text-gray-900">{channel.totalListings}</p>
            </div>
            {Object.entries(channel.statusCounts).map(([status, count]) => (
              <div key={status}>
                <p className="text-xs text-gray-500">{status}</p>
                <p className="text-xl font-medium text-gray-900">{count}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <button className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700">
              Sync Listings
            </button>
            <button className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-md">
              View Errors
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
