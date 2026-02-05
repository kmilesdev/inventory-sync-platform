import { getCurrentUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { getOrgApiKeys, API_PERMISSIONS } from '@/core/services/apiKeyService'
import { ApiKeyList } from './api-key-list'
import { CreateApiKeyForm } from './create-form'
import Link from 'next/link'

export default async function ApiKeysPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if (user.role !== 'ADMIN') {
    return (
      <div className="p-6 text-center text-red-600">
        Only administrators can manage API keys.
      </div>
    )
  }

  const apiKeys = await getOrgApiKeys(user.orgId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">API Keys</h2>
          <p className="text-sm text-gray-500 mt-1">Manage API access for external integrations</p>
        </div>
        <Link
          href="/dashboard/settings/connectors"
          className="text-sm text-blue-600 hover:text-blue-800"
        >
          &larr; Connectors
        </Link>
      </div>

      <CreateApiKeyForm permissions={Object.entries(API_PERMISSIONS)} />

      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-md font-medium text-gray-900">Active API Keys</h3>
        </div>
        <ApiKeyList apiKeys={apiKeys} />
      </div>
    </div>
  )
}
