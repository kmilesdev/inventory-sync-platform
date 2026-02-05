'use client'

import { useState } from 'react'
import { processReturn } from './actions'

interface Item {
  id: string
  sku: string
  title: string
}

interface Location {
  id: string
  name: string
}

const RETURN_REASONS = [
  { value: 'CHANGED_MIND', label: 'Customer Changed Mind' },
  { value: 'NOT_AS_DESCRIBED', label: 'Not as Described' },
  { value: 'DEFECTIVE', label: 'Defective / Quality Issue' },
  { value: 'WRONG_ITEM', label: 'Wrong Item Shipped' },
  { value: 'SIZING', label: 'Sizing Issue' },
  { value: 'AUTHENTICITY', label: 'Authenticity Concern' },
  { value: 'OTHER', label: 'Other' },
]

const RETURN_OUTCOMES = [
  { value: 'RESTOCKED', label: 'Restock for Sale', description: 'Item is in sellable condition' },
  { value: 'DAMAGED', label: 'Mark as Damaged', description: 'Item cannot be resold' },
  { value: 'REFURBISH', label: 'Send for Refurbishment', description: 'Item needs repair/cleaning' },
]

export function ReturnForm({ soldItems, locations }: { soldItems: Item[]; locations: Location[] }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [selectedItem, setSelectedItem] = useState('')
  const [outcome, setOutcome] = useState('RESTOCKED')

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPending(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)

    try {
      const result = await processReturn(formData)
      if (result.success) {
        setSuccess(true)
        setSelectedItem('')
        ;(e.target as HTMLFormElement).reset()
      } else {
        setError(result.error || 'Failed to process return')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process return')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded text-sm">
          Return processed successfully
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Sold Item</label>
        <select
          name="itemId"
          required
          value={selectedItem}
          onChange={(e) => setSelectedItem(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Select item to return</option>
          {soldItems.map((item) => (
            <option key={item.id} value={item.id}>
              {item.sku} - {item.title}
            </option>
          ))}
        </select>
        {soldItems.length === 0 && (
          <p className="text-xs text-gray-500 mt-1">No sold items available for return</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Return Reason</label>
        <select
          name="returnReason"
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Select reason</option>
          {RETURN_REASONS.map((reason) => (
            <option key={reason.value} value={reason.value}>
              {reason.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Outcome</label>
        <div className="space-y-2">
          {RETURN_OUTCOMES.map((opt) => (
            <label
              key={opt.value}
              className={`flex items-start p-3 border rounded-lg cursor-pointer transition-colors ${
                outcome === opt.value ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name="returnOutcome"
                value={opt.value}
                checked={outcome === opt.value}
                onChange={(e) => setOutcome(e.target.value)}
                className="mt-0.5 mr-3"
              />
              <div>
                <div className="font-medium text-sm text-gray-900">{opt.label}</div>
                <div className="text-xs text-gray-500">{opt.description}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Return to Location</label>
        <select
          name="locationId"
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Select location</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
        <textarea
          name="notes"
          rows={2}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Additional details about the return..."
        />
      </div>

      <button
        type="submit"
        disabled={pending || !selectedItem}
        className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {pending ? 'Processing...' : 'Process Return'}
      </button>
    </form>
  )
}
