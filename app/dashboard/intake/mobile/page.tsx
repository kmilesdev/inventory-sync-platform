import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { MobileIntakeForm } from './mobile-form'

export default async function MobileIntakePage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  if (!['ADMIN', 'MANAGER', 'INTAKE'].includes(user.role)) {
    return (
      <div className="p-6 text-center text-red-600">
        You do not have permission to access intake.
      </div>
    )
  }

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.MOBILE_INTAKE)

  if (!enabled) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Mobile Intake</h2>
        <p className="text-gray-500">This premium feature is not enabled for your organization.</p>
      </div>
    )
  }

  const locations = await prisma.location.findMany({
    where: { orgId: user.orgId },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-gray-900">Mobile Intake</h2>
        <p className="text-sm text-gray-500">Quick item entry with camera support</p>
      </div>

      <MobileIntakeForm locations={locations} />
    </div>
  )
}
