'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface BulkItem {
  itemId: string
  sku: string
  title: string
  currentPrice: number
  suggestedLow: number
  suggestedHigh: number
  changePercent: number
  confidence: number
  reason: string
}

interface Props {
  locations: Array<{ id: string; name: string }>
  categories: string[]
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
}

export function BulkRepricingList({ locations, categories }: Props) {
  const [items, setItems] = useState<BulkItem[]>([])
  const [loading, setLoading] = useState(true)
  const [locationId, setLocationId] = useState('')
  const [category, setCategory] = useState('')
  const [applying, setApplying] = useState<string | null>(null)

  async function fetchSuggestions() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (locationId) params.set('locationId', locationId)
      if (category) params.set('category', category)
      
      const res = await fetch(`/api/pricing/bulk?${params}`)
      if (res.ok) {
        const data = await res.json()
        setItems(data.suggestions)
      }
    } catch {
    } finally {
      setLoading(false)
    }
  }

  async function applyPrice(item: BulkItem) {
    setApplying(item.itemId)
    try {
      const suggestedPrice = (item.suggestedLow + item.suggestedHigh) / 2
      const res = await fetch('/api/pricing/change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: item.itemId,
          newPrice: suggestedPrice,
          reason: 'Bulk repricing suggestion',
        }),
      })
      if (res.ok) {
        setItems(prev => prev.filter(i => i.itemId !== item.itemId))
      }
    } finally {
      setApplying(null)
    }
  }

  useEffect(() => {
    fetchSuggestions()
  }, [locationId, category])

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-gray-900">Bulk Repricing Suggestions</h3>
          <div className="flex gap-2">
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="text-sm border border-gray-300 rounded-md px-3 py-1"
            >
              <option value="">All Locations</option>
              {locations.map(loc => (
                <option key={loc.id} value={loc.id}>{loc.name}</option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="text-sm border border-gray-300 rounded-md px-3 py-1"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="px-6 py-8 text-center text-gray-500">Loading suggestions...</div>
      ) : items.length === 0 ? (
        <div className="px-6 py-8 text-center text-gray-500">
          No repricing suggestions at this time. Items are priced within market range.
        </div>
      ) : (
        <div className="divide-y divide-gray-200">
          {items.map((item) => (
            <div key={item.itemId} className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <Link 
                    href={`/dashboard/items/${item.itemId}`}
                    className="font-medium text-gray-900 hover:text-blue-600"
                  >
                    {item.title}
                  </Link>
                  <p className="text-sm text-gray-500">SKU: {item.sku}</p>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Current</p>
                    <p className="font-medium text-gray-900">{formatCurrency(item.currentPrice)}</p>
                  </div>
                  <div className="text-center">
                    <span className={`px-2 py-1 rounded text-sm font-medium ${
                      item.changePercent > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {item.changePercent > 0 ? '+' : ''}{item.changePercent.toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Suggested</p>
                    <p className="font-medium text-blue-600">
                      {formatCurrency(item.suggestedLow)} - {formatCurrency(item.suggestedHigh)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Confidence</p>
                    <p className="font-medium text-gray-900">{Math.round(item.confidence * 100)}%</p>
                  </div>
                  <button
                    onClick={() => applyPrice(item)}
                    disabled={applying === item.itemId}
                    className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {applying === item.itemId ? 'Applying...' : 'Apply'}
                  </button>
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-1">{item.reason}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
