import { LocationForm } from '../location-form'

export default function NewLocationPage() {
  return (
    <div>
      <h2 className="text-lg font-medium text-gray-900 mb-4">Add Location</h2>
      <div className="bg-white rounded-lg shadow p-6 max-w-lg">
        <LocationForm />
      </div>
    </div>
  )
}
