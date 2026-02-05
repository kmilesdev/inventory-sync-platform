'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface PriceChange {
  id: string
  oldPrice: string
  newPrice: string
  changePercent: string
  reason: string | null
  createdAt: string
  item: { id: string; sku: string; title: string; category: string | null }
  requester: { id: string; name: string | null; email: string }
}

function formatCurrency(value: string | number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))
}

export function PendingApprovals() {
  const [changes, setChanges] = useState<PriceChange[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)

  async function fetchPending() {
    try {
      const res = await fetch('/api/pricing/change')
      if (res.ok) {
        const data = await res.json()
        setChanges(data.changes)
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleAction(changeId: string, action: 'approve' | 'reject') {
    setProcessing(changeId)
    try {
      const res = await fetch('/api/pricing/change', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ changeId, action }),
      })
      if (res.ok) {
        setChanges(prev => prev.filter(c => c.id !== changeId))
      }
    } finally {
      setProcessing(null)
    }
  }

  useEffect(() => {
    fetchPending()
  }, [])

  if (loading) return null
  if (changes.length === 0) return null

  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
      <h3 className="font-medium text-yellow-800 mb-3">
        Pending Price Approvals ({changes.length})
      </h3>
      <div className="space-y-3">
        {changes.map((change) => (
          <div key={change.id} className="bg-white rounded-lg p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <Link 
                  href={`/dashboard/items/${change.item.id}`}
                  className="font-medium text-gray-900 hover:text-blue-600"
                >
                  {change.item.title}
                </Link>
                <p className="text-sm text-gray-500">
                  {formatCurrency(change.oldPrice)} &rarr; {formatCurrency(change.newPrice)}
                  <span className={`ml-2 ${Number(change.changePercent) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ({Number(change.changePercent) > 0 ? '+' : ''}{Number(change.changePercent).toFixed(1)}%)
                  </span>
                </p>
                <p className="text-xs text-gray-400">
                  Requested by {change.requester.name || change.requester.email}
                  {change.reason && ` - "${change.reason}"`}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleAction(change.id, 'reject')}
                  disabled={processing === change.id}
                  className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-md disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleAction(change.id, 'approve')}
                  disabled={processing === change.id}
                  className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                >
                  Approve
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
