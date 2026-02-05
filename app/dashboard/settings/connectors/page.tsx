import { prisma } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { getOrgConnectors } from '@/core/services/connectorService'
import { ConnectorCard } from './connector-card'
import Link from 'next/link'

export default async function ConnectorsSettingsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if (!['ADMIN', 'MANAGER'].includes(user.role)) {
    return (
      <div className="p-6 text-center text-red-600">
        You do not have permission to access this page.
      </div>
    )
  }

  const connectors = await getOrgConnectors(user.orgId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Connectors</h2>
          <p className="text-sm text-gray-500 mt-1">Manage integrations with external systems</p>
        </div>
        <Link
          href="/dashboard/settings/api-keys"
          className="text-sm text-blue-600 hover:text-blue-800"
        >
          API Keys &rarr;
        </Link>
      </div>

      <div className="grid gap-6">
        {connectors.map((connector) => (
          <ConnectorCard key={connector.name} connector={connector} />
        ))}
      </div>

      {connectors.length === 0 && (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          No connectors available
        </div>
      )}
    </div>
  )
}
