import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import { isFeatureEnabled, PREMIUM_FEATURES } from '@/lib/featureFlags'
import { BulkRepricingList } from './bulk-repricing-list'
import { PendingApprovals } from './pending-approvals'

export default async function PricingPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const enabled = await isFeatureEnabled(user.orgId, PREMIUM_FEATURES.PRICING_INTELLIGENCE)

  if (!enabled) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Pricing Intelligence</h2>
        <p className="text-gray-500">This premium feature is not enabled for your organization.</p>
      </div>
    )
  }

  const locations = await prisma.location.findMany({
    where: { orgId: user.orgId },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })

  const categories = await prisma.item.findMany({
    where: { location: { orgId: user.orgId }, category: { not: null } },
    select: { category: true },
    distinct: ['category'],
  })

  const isManager = ['ADMIN', 'MANAGER'].includes(user.role)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Pricing Intelligence</h2>
        <p className="text-sm text-gray-500 mt-1">AI-powered pricing suggestions based on historical sales data</p>
      </div>

      {isManager && <PendingApprovals />}

      <BulkRepricingList 
        locations={locations} 
        categories={categories.map(c => c.category!).filter(Boolean)} 
      />
    </div>
  )
}
