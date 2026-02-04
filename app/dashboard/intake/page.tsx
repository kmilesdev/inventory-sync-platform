import { prisma } from '@/lib/db'
import IntakeForm from './intake-form'

export default async function IntakePage() {
  const locations = await prisma.location.findMany({
    orderBy: { name: 'asc' },
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Item Intake</h1>
      <div className="bg-white rounded-lg shadow-sm p-6">
        <IntakeForm locations={locations} />
      </div>
    </div>
  )
}
