'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createIntakeItem } from './actions'

interface Location {
  id: string
  name: string
}

const CONDITION_GRADES = [
  { value: 'NEW', label: 'New with Tags' },
  { value: 'LIKE_NEW', label: 'Like New' },
  { value: 'EXCELLENT', label: 'Excellent' },
  { value: 'VERY_GOOD', label: 'Very Good' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
]

const CATEGORIES = [
  'Sneakers',
  'Streetwear',
  'Luxury',
  'Watches',
  'Bags',
  'Accessories',
  'Other',
]

const PAYOUT_TYPES = [
  { value: 'CONSIGNMENT', label: 'Consignment' },
  { value: 'BUY_OUTRIGHT', label: 'Buy Outright' },
  { value: 'TRADE_IN', label: 'Trade-In' },
]

const PAYOUT_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'CHECK', label: 'Check' },
  { value: 'VENMO', label: 'Venmo' },
  { value: 'PAYPAL', label: 'PayPal' },
  { value: 'ZELLE', label: 'Zelle' },
  { value: 'STORE_CREDIT', label: 'Store Credit' },
]

export default function IntakeForm({ locations }: { locations: Location[] }) {
  const router = useRouter()
  const [photoUrls, setPhotoUrls] = useState<string[]>([''])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [payoutType, setPayoutType] = useState('')

  const addPhotoField = () => {
    setPhotoUrls([...photoUrls, ''])
  }

  const removePhotoField = (index: number) => {
    setPhotoUrls(photoUrls.filter((_, i) => i !== index))
  }

  const updatePhotoUrl = (index: number, value: string) => {
    const updated = [...photoUrls]
    updated[index] = value
    setPhotoUrls(updated)
  }

  async function handleSubmit(formData: FormData) {
    setIsSubmitting(true)
    setError(null)

    const validPhotos = photoUrls.filter(url => url.trim() !== '')
    formData.set('photos', JSON.stringify(validPhotos))

    try {
      const result = await createIntakeItem(formData)
      if (result.success) {
        router.push(`/dashboard/items/${result.itemId}`)
      } else {
        setError(result.error || 'Failed to create item')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create item')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">SKU</label>
          <input
            type="text"
            name="sku"
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., NIKE-AJ1-BLK-10"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
          <input
            type="text"
            name="title"
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Nike Air Jordan 1 Black"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <select
            name="category"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select category</option>
            {CATEGORIES.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Size</label>
          <input
            type="text"
            name="size"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., 10, M, OS"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Price</label>
          <input
            type="number"
            name="price"
            step="0.01"
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="0.00"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Cost</label>
          <input
            type="number"
            name="cost"
            step="0.01"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="0.00"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
          <select
            name="locationId"
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select location</option>
            {locations.map(loc => (
              <option key={loc.id} value={loc.id}>{loc.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Sub-Location</label>
          <select
            name="subStatus"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Not specified</option>
            <option value="BACKROOM">Backroom</option>
            <option value="FLOOR">Floor</option>
          </select>
        </div>
      </div>

      <div className="border-t pt-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Condition & Authentication</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Condition</label>
            <input
              type="text"
              name="condition"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., New, Used, Worn"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Condition Grade</label>
            <select
              name="conditionGrade"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select grade</option>
              {CONDITION_GRADES.map(grade => (
                <option key={grade.value} value={grade.value}>{grade.label}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Authentication Notes</label>
            <textarea
              name="authenticationNotes"
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Authentication details, legit check notes, proof of purchase info..."
            />
          </div>
        </div>
      </div>

      <div className="border-t pt-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Payout Terms</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payout Type</label>
            <select
              name="payoutType"
              value={payoutType}
              onChange={(e) => setPayoutType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select type</option>
              {PAYOUT_TYPES.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payout Method</label>
            <select
              name="payoutMethod"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select method</option>
              {PAYOUT_METHODS.map(method => (
                <option key={method.value} value={method.value}>{method.label}</option>
              ))}
            </select>
          </div>

          {payoutType === 'CONSIGNMENT' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Consignment Split (%)
                </label>
                <input
                  type="number"
                  name="consignmentSplit"
                  min="0"
                  max="100"
                  step="0.5"
                  placeholder="e.g., 70 (seller gets 70%)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Percentage the consignor receives on sale</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Consignor Name</label>
                <input
                  type="text"
                  name="consignorName"
                  placeholder="Full name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Consignor Contact</label>
                <input
                  type="text"
                  name="consignorContact"
                  placeholder="Email or phone"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </>
          )}
        </div>
      </div>

      <div className="border-t pt-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium text-gray-900">Photos</h3>
          <button
            type="button"
            onClick={addPhotoField}
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            + Add Photo URL
          </button>
        </div>
        
        <div className="space-y-3">
          {photoUrls.map((url, index) => (
            <div key={index} className="flex gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => updatePhotoUrl(index, e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="https://example.com/photo.jpg"
              />
              {photoUrls.length > 1 && (
                <button
                  type="button"
                  onClick={() => removePhotoField(index)}
                  className="px-3 py-2 text-red-600 hover:text-red-800"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="text-sm text-gray-500 mt-2">Enter URLs to item photos</p>
      </div>

      <div className="border-t pt-6 flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Creating...' : 'Create Item'}
        </button>
      </div>
    </form>
  )
}
