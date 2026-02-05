'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Props {
  locations: Array<{ id: string; name: string }>
}

export function MobileIntakeForm({ locations }: Props) {
  const router = useRouter()
  const [step, setStep] = useState<'photo' | 'details' | 'confirm'>('photo')
  const [photoUrl, setPhotoUrl] = useState('')
  const [form, setForm] = useState({
    title: '',
    category: '',
    size: '',
    condition: 'Good',
    conditionGrade: 'B',
    price: '',
    locationId: locations[0]?.id || '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [createdItem, setCreatedItem] = useState<{ id: string; sku: string } | null>(null)

  function handleChange(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function handleSubmit() {
    setSubmitting(true)
    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          price: parseFloat(form.price),
          photos: photoUrl ? [photoUrl] : [],
        }),
      })
      
      if (res.ok) {
        const data = await res.json()
        setCreatedItem(data.item)
        setStep('confirm')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (step === 'confirm' && createdItem) {
    return (
      <div className="bg-white rounded-2xl shadow-lg p-6 text-center space-y-6">
        <div className="w-20 h-20 mx-auto bg-green-100 rounded-full flex items-center justify-center">
          <svg className="w-10 h-10 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <div>
          <h3 className="text-xl font-semibold text-gray-900">Item Created!</h3>
          <p className="text-gray-500 mt-1">SKU: {createdItem.sku}</p>
        </div>
        <div className="space-y-3">
          <button
            onClick={() => router.push(`/dashboard/items/${createdItem.id}/print`)}
            className="w-full py-4 bg-blue-600 text-white text-lg font-semibold rounded-xl"
          >
            Print Label
          </button>
          <button
            onClick={() => {
              setStep('photo')
              setPhotoUrl('')
              setForm({ ...form, title: '', price: '' })
              setCreatedItem(null)
            }}
            className="w-full py-4 bg-gray-100 text-gray-900 text-lg font-semibold rounded-xl"
          >
            Add Another Item
          </button>
        </div>
      </div>
    )
  }

  if (step === 'photo') {
    return (
      <div className="bg-white rounded-2xl shadow-lg p-6 space-y-6">
        <div className="aspect-square bg-gray-100 rounded-xl flex items-center justify-center">
          {photoUrl ? (
            <img src={photoUrl} alt="Item" className="w-full h-full object-cover rounded-xl" />
          ) : (
            <div className="text-center text-gray-400">
              <svg className="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <p className="mt-2">Tap to add photo</p>
            </div>
          )}
        </div>

        <input
          type="url"
          value={photoUrl}
          onChange={(e) => setPhotoUrl(e.target.value)}
          placeholder="Enter image URL..."
          className="w-full px-4 py-3 border border-gray-300 rounded-xl text-lg"
        />

        <button
          onClick={() => setStep('details')}
          className="w-full py-4 bg-blue-600 text-white text-lg font-semibold rounded-xl"
        >
          {photoUrl ? 'Continue' : 'Skip Photo'}
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6 space-y-4">
      <input
        type="text"
        value={form.title}
        onChange={(e) => handleChange('title', e.target.value)}
        placeholder="Item title"
        className="w-full px-4 py-4 border border-gray-300 rounded-xl text-lg"
      />

      <div className="grid grid-cols-2 gap-3">
        <input
          type="text"
          value={form.category}
          onChange={(e) => handleChange('category', e.target.value)}
          placeholder="Category"
          className="px-4 py-3 border border-gray-300 rounded-xl"
        />
        <input
          type="text"
          value={form.size}
          onChange={(e) => handleChange('size', e.target.value)}
          placeholder="Size"
          className="px-4 py-3 border border-gray-300 rounded-xl"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <select
          value={form.condition}
          onChange={(e) => handleChange('condition', e.target.value)}
          className="px-4 py-3 border border-gray-300 rounded-xl bg-white"
        >
          <option value="New">New</option>
          <option value="Like New">Like New</option>
          <option value="Good">Good</option>
          <option value="Fair">Fair</option>
          <option value="Poor">Poor</option>
        </select>
        <select
          value={form.conditionGrade}
          onChange={(e) => handleChange('conditionGrade', e.target.value)}
          className="px-4 py-3 border border-gray-300 rounded-xl bg-white"
        >
          <option value="A">A - Excellent</option>
          <option value="B">B - Good</option>
          <option value="C">C - Fair</option>
          <option value="D">D - Poor</option>
        </select>
      </div>

      <input
        type="number"
        step="0.01"
        value={form.price}
        onChange={(e) => handleChange('price', e.target.value)}
        placeholder="Price"
        className="w-full px-4 py-4 border border-gray-300 rounded-xl text-2xl text-center font-semibold"
      />

      <select
        value={form.locationId}
        onChange={(e) => handleChange('locationId', e.target.value)}
        className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-white"
      >
        {locations.map(loc => (
          <option key={loc.id} value={loc.id}>{loc.name}</option>
        ))}
      </select>

      <div className="flex gap-3 pt-2">
        <button
          onClick={() => setStep('photo')}
          className="flex-1 py-4 bg-gray-100 text-gray-700 text-lg font-semibold rounded-xl"
        >
          Back
        </button>
        <button
          onClick={handleSubmit}
          disabled={submitting || !form.title || !form.price || !form.locationId}
          className="flex-1 py-4 bg-green-600 text-white text-lg font-semibold rounded-xl disabled:opacity-50"
        >
          {submitting ? 'Creating...' : 'Create Item'}
        </button>
      </div>
    </div>
  )
}
