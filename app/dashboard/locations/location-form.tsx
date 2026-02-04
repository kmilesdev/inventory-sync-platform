'use client'

import { createLocation, updateLocation } from './actions'

type LocationFormProps = {
  location?: {
    id: string
    name: string
    externalSystem: string | null
    externalId: string | null
  }
}

export function LocationForm({ location }: LocationFormProps) {
  const action = location
    ? updateLocation.bind(null, location.id)
    : createLocation

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700">
          Name
        </label>
        <input
          type="text"
          name="name"
          id="name"
          defaultValue={location?.name || ''}
          required
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm px-3 py-2 border"
        />
      </div>

      <div>
        <label htmlFor="externalSystem" className="block text-sm font-medium text-gray-700">
          External System (optional)
        </label>
        <input
          type="text"
          name="externalSystem"
          id="externalSystem"
          defaultValue={location?.externalSystem || ''}
          placeholder="e.g., shopify"
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm px-3 py-2 border"
        />
      </div>

      <div>
        <label htmlFor="externalId" className="block text-sm font-medium text-gray-700">
          External ID (optional)
        </label>
        <input
          type="text"
          name="externalId"
          id="externalId"
          defaultValue={location?.externalId || ''}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm px-3 py-2 border"
        />
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
        >
          {location ? 'Update' : 'Create'} Location
        </button>
        <a
          href="/dashboard/locations"
          className="px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-200"
        >
          Cancel
        </a>
      </div>
    </form>
  )
}
