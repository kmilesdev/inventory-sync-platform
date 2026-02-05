'use client'

import { useState, useEffect } from 'react'

interface PricingSuggestion {
  suggestedLow: number
  suggestedHigh: number
  confidence: number
  explanation: string
  basedOnCount: number
  avgDaysToSell: number | null
  comparables: Array<{
    title: string
    price: number
    daysToSell: number
    soldAt: string
  }>
}

interface Props {
  itemId: string
  currentPrice: number
  featureEnabled: boolean
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
}

function getConfidenceColor(confidence: number): string {
  if (confidence >= 0.7) return 'text-green-600 bg-green-100'
  if (confidence >= 0.5) return 'text-yellow-600 bg-yellow-100'
  return 'text-red-600 bg-red-100'
}

export function PricingPanel({ itemId, currentPrice, featureEnabled }: Props) {
  const [suggestion, setSuggestion] = useState<PricingSuggestion | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [newPrice, setNewPrice] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [changeResult, setChangeResult] = useState<{ requiresApproval: boolean } | null>(null)

  async function fetchSuggestion() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/pricing/suggest?itemId=${itemId}`)
      if (res.ok) {
        const data = await res.json()
        setSuggestion(data)
        setNewPrice(((data.suggestedLow + data.suggestedHigh) / 2).toFixed(2))
      } else {
        const data = await res.json()
        setError(data.error || 'Failed to get suggestion')
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  async function handlePriceChange() {
    if (!newPrice) return
    setSubmitting(true)
    setChangeResult(null)
    try {
      const res = await fetch('/api/pricing/change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, newPrice: parseFloat(newPrice), reason }),
      })
      if (res.ok) {
        const data = await res.json()
        setChangeResult(data)
        if (!data.requiresApproval) {
          setTimeout(() => window.location.reload(), 1500)
        }
      } else {
        const data = await res.json()
        setError(data.error || 'Failed to update price')
      }
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    if (featureEnabled) {
      fetchSuggestion()
    }
  }, [featureEnabled, itemId])

  if (!featureEnabled) {
    return (
      <div className="bg-gray-50 rounded-lg p-4 text-center text-gray-500 text-sm">
        Pricing Intelligence is not enabled for your organization.
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">AI Pricing Suggestion</h3>
        <button
          onClick={fetchSuggestion}
          disabled={loading}
          className="text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50"
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      {suggestion && (
        <>
          <div className="grid grid-cols-3 gap-4 p-4 bg-blue-50 rounded-lg">
            <div>
              <p className="text-xs text-gray-500">Suggested Range</p>
              <p className="text-lg font-semibold text-gray-900">
                {formatCurrency(suggestion.suggestedLow)} - {formatCurrency(suggestion.suggestedHigh)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Confidence</p>
              <span className={`inline-block px-2 py-1 text-sm font-medium rounded ${getConfidenceColor(suggestion.confidence)}`}>
                {Math.round(suggestion.confidence * 100)}%
              </span>
            </div>
            <div>
              <p className="text-xs text-gray-500">Avg Days to Sell</p>
              <p className="text-lg font-semibold text-gray-900">
                {suggestion.avgDaysToSell ?? 'N/A'}
              </p>
            </div>
          </div>

          <p className="text-sm text-gray-600">{suggestion.explanation}</p>

          {suggestion.comparables.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Recent Comparable Sales</p>
              <div className="space-y-1">
                {suggestion.comparables.map((c, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700 truncate flex-1">{c.title}</span>
                    <span className="text-gray-900 font-medium ml-2">{formatCurrency(c.price)}</span>
                    <span className="text-gray-500 ml-2">{c.daysToSell}d</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border-t pt-4">
            <p className="text-sm font-medium text-gray-700 mb-2">Update Price</p>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="New price"
              />
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="Reason (optional)"
              />
              <button
                onClick={handlePriceChange}
                disabled={submitting || !newPrice}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Updating...' : 'Update'}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Current: {formatCurrency(currentPrice)}. Changes over 15% require manager approval.
            </p>
          </div>

          {changeResult && (
            <div className={`p-3 rounded text-sm ${
              changeResult.requiresApproval 
                ? 'bg-yellow-50 border border-yellow-200 text-yellow-800' 
                : 'bg-green-50 border border-green-200 text-green-800'
            }`}>
              {changeResult.requiresApproval 
                ? 'Price change submitted for manager approval.' 
                : 'Price updated successfully!'}
            </div>
          )}
        </>
      )}
    </div>
  )
}
