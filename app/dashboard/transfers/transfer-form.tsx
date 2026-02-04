'use client'

import { useState } from 'react'
import { createTransfer } from './actions'

type Props = {
  locations: { id: string; name: string }[]
  items: { id: string; sku: string; title: string; locationId: string }[]
  preselectedItemId?: string
}

export function TransferForm({ locations, items, preselectedItemId }: Props) {
  const [selectedItem, setSelectedItem] = useState(preselectedItemId || '')
  const [pending, setPending] = useState(false)

  const selectedItemData = items.find((i) => i.id === selectedItem)
  const availableDestinations = locations.filter(
    (l) => l.id !== selectedItemData?.locationId
  )

  const handleSubmit = async (formData: FormData) => {
    setPending(true)
    try {
      await createTransfer(formData)
      setSelectedItem('')
    } catch (error) {
      console.error('Transfer failed:', error)
    } finally {
      setPending(false)
    }
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Item</label>
        <select
          name="itemId"
          value={selectedItem}
          onChange={(e) => setSelectedItem(e.target.value)}
          required
          className="w-full rounded-md border-gray-300 shadow-sm text-sm border px-3 py-2"
        >
          <option value="">Select item...</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.sku} - {item.title}
            </option>
          ))}
        </select>
      </div>

      {selectedItemData && (
        <div className="text-sm text-gray-500">
          Current location: {locations.find((l) => l.id === selectedItemData.locationId)?.name}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Destination</label>
        <select
          name="toLocationId"
          required
          disabled={!selectedItem}
          className="w-full rounded-md border-gray-300 shadow-sm text-sm border px-3 py-2 disabled:bg-gray-100"
        >
          <option value="">Select destination...</option>
          {availableDestinations.map((loc) => (
            <option key={loc.id} value={loc.id}>{loc.name}</option>
          ))}
        </select>
      </div>

      <button
        type="submit"
        disabled={pending || !selectedItem}
        className="w-full px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
      >
        {pending ? 'Creating...' : 'Create Transfer'}
      </button>
    </form>
  )
}
