'use client'

import { useState } from 'react'

interface ApiKeyData {
  id: string
  name: string
  keyPrefix: string
  permissions: string[]
  expiresAt: Date | null
  lastUsedAt: Date | null
  createdAt: Date
}

function formatDate(date: Date | null): string {
  if (!date) return 'Never'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

export function ApiKeyList({ apiKeys }: { apiKeys: ApiKeyData[] }) {
  const [revoking, setRevoking] = useState<string | null>(null)

  async function handleRevoke(id: string) {
    if (!confirm('Are you sure you want to revoke this API key? This action cannot be undone.')) {
      return
    }

    setRevoking(id)
    try {
      const res = await fetch('/api/api-keys', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })

      if (res.ok) {
        window.location.reload()
      }
    } finally {
      setRevoking(null)
    }
  }

  if (apiKeys.length === 0) {
    return (
      <div className="px-6 py-8 text-center text-gray-500">
        No API keys created yet
      </div>
    )
  }

  return (
    <div className="divide-y divide-gray-200">
      {apiKeys.map((key) => (
        <div key={key.id} className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span className="font-medium text-gray-900">{key.name}</span>
                <code className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                  {key.keyPrefix}...
                </code>
              </div>
              <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                <span>Created: {formatDate(key.createdAt)}</span>
                <span>Last used: {formatDate(key.lastUsedAt)}</span>
                {key.expiresAt && <span>Expires: {formatDate(key.expiresAt)}</span>}
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {key.permissions.map((perm) => (
                  <span key={perm} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded">
                    {perm}
                  </span>
                ))}
              </div>
            </div>
            <button
              onClick={() => handleRevoke(key.id)}
              disabled={revoking === key.id}
              className="px-3 py-1.5 text-sm text-red-600 hover:text-red-800 hover:bg-red-50 rounded disabled:opacity-50"
            >
              {revoking === key.id ? 'Revoking...' : 'Revoke'}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
