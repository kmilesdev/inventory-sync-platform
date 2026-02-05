'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface ItemResult {
  id: string
  sku: string
  title: string
  status: string
  price: string
  location: { name: string }
}

export function ScanInput() {
  const router = useRouter()
  const [input, setInput] = useState('')
  const [searching, setSearching] = useState(false)
  const [result, setResult] = useState<ItemResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSearch() {
    if (!input.trim()) return
    
    setSearching(true)
    setError(null)
    setResult(null)

    try {
      const res = await fetch(`/api/scan?code=${encodeURIComponent(input.trim())}`)
      const data = await res.json()

      if (res.ok && data.item) {
        setResult(data.item)
      } else {
        setError(data.error || 'Item not found')
      }
    } catch {
      setError('Network error')
    } finally {
      setSearching(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-lg p-6 space-y-4">
        <div className="aspect-video bg-gray-100 rounded-xl flex items-center justify-center">
          <div className="text-center text-gray-400">
            <svg className="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
            <p className="mt-2 text-sm">Camera scanning coming soon</p>
            <p className="text-xs">Enter code manually below</p>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Enter SKU, item ID, or barcode..."
            className="flex-1 px-4 py-4 border border-gray-300 rounded-xl text-lg"
            autoFocus
          />
          <button
            onClick={handleSearch}
            disabled={searching || !input.trim()}
            className="px-6 py-4 bg-blue-600 text-white font-semibold rounded-xl disabled:opacity-50"
          >
            {searching ? '...' : 'Go'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {result && (
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{result.title}</h3>
              <p className="text-sm text-gray-500">SKU: {result.sku}</p>
            </div>
            <span className={`px-2 py-1 rounded text-sm font-medium ${
              result.status === 'IN_STOCK' ? 'bg-green-100 text-green-800' :
              result.status === 'SOLD' ? 'bg-gray-100 text-gray-800' :
              'bg-yellow-100 text-yellow-800'
            }`}>
              {result.status}
            </span>
          </div>
          
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <p className="text-xs text-gray-500">Price</p>
              <p className="text-xl font-semibold text-gray-900">${Number(result.price).toFixed(2)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Location</p>
              <p className="text-lg text-gray-900">{result.location.name}</p>
            </div>
          </div>

          <div className="flex gap-3">
            <Link
              href={`/dashboard/items/${result.id}`}
              className="flex-1 py-3 text-center bg-blue-600 text-white font-semibold rounded-xl"
            >
              View Details
            </Link>
            <Link
              href={`/dashboard/items/${result.id}/print`}
              className="flex-1 py-3 text-center bg-gray-100 text-gray-700 font-semibold rounded-xl"
            >
              Print Label
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
