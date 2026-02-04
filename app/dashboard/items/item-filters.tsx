'use client'

import { useRouter, useSearchParams } from 'next/navigation'

type FilterOptions = {
  locations: { id: string; name: string }[]
  categories: string[]
  sizes: string[]
  statuses: string[]
}

export function ItemFilters({ options }: { options: FilterOptions }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    router.push(`/dashboard/items?${params.toString()}`)
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Location</label>
          <select
            className="w-full rounded-md border-gray-300 shadow-sm text-sm border px-2 py-1.5"
            value={searchParams.get('location') || ''}
            onChange={(e) => updateFilter('location', e.target.value)}
          >
            <option value="">All Locations</option>
            {options.locations.map((loc) => (
              <option key={loc.id} value={loc.id}>{loc.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
          <select
            className="w-full rounded-md border-gray-300 shadow-sm text-sm border px-2 py-1.5"
            value={searchParams.get('status') || ''}
            onChange={(e) => updateFilter('status', e.target.value)}
          >
            <option value="">All Statuses</option>
            {options.statuses.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Category</label>
          <select
            className="w-full rounded-md border-gray-300 shadow-sm text-sm border px-2 py-1.5"
            value={searchParams.get('category') || ''}
            onChange={(e) => updateFilter('category', e.target.value)}
          >
            <option value="">All Categories</option>
            {options.categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Size</label>
          <select
            className="w-full rounded-md border-gray-300 shadow-sm text-sm border px-2 py-1.5"
            value={searchParams.get('size') || ''}
            onChange={(e) => updateFilter('size', e.target.value)}
          >
            <option value="">All Sizes</option>
            {options.sizes.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}
