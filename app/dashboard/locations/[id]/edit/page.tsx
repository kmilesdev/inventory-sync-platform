import { prisma } from '@/lib/db'
import { notFound } from 'next/navigation'
import { LocationForm } from '../../location-form'

export default async function EditLocationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const location = await prisma.location.findUnique({
    where: { id },
  })

  if (!location) {
    notFound()
  }

  return (
    <div>
      <h2 className="text-lg font-medium text-gray-900 mb-4">Edit Location</h2>
      <div className="bg-white rounded-lg shadow p-6 max-w-lg">
        <LocationForm location={location} />
      </div>
    </div>
  )
}
